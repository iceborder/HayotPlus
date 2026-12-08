from datetime import timedelta

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Exists, OuterRef, Q
from django.utils import timezone
from rest_framework.exceptions import NotFound

from access.models import AuditEvent
from access.services import account_role, record_access

from .models import Appointment, Confirmation, Slot


State = Appointment.State
HOLD_LENGTH = timedelta(minutes=10)


class BookingConflict(Exception):
    def __init__(self, code, alternatives=()):
        self.code = code
        self.alternatives = alternatives


def visible_slots():
    return Slot.objects.filter(is_open=True, doctor__license_verified=True, doctor__clinic__verified=True)


def active_appointment(now):
    return Q(state__in=[State.CONFIRMED, State.ARRIVED]) | Q(state=State.HELD, hold_until__gt=now)


def available_slots(now):
    active = Appointment.objects.filter(
        active_appointment(now),
        slot_id=OuterRef("pk"),
    )
    return visible_slots().filter(starts_at__gt=now).filter(~Exists(active))


def available_for_patient(now, patient_id, *, replacing=None):
    busy_times = Appointment.objects.filter(
        active_appointment(now),
        patient_id=patient_id,
        starts_at=OuterRef("starts_at"),
    ).exclude(pk=replacing)
    return available_slots(now).filter(~Exists(busy_times))


def alternatives(slot, patient, now, *, replacing=None):
    candidates = available_for_patient(now, patient.pk, replacing=replacing).filter(
        doctor_id=slot.doctor_id,
    ).exclude(pk=slot.pk)
    earlier = candidates.filter(starts_at__lt=slot.starts_at).order_by("-starts_at")[:3]
    later = candidates.filter(starts_at__gt=slot.starts_at).order_by("starts_at")[:3]
    return sorted([*earlier, *later], key=lambda item: (abs(item.starts_at - slot.starts_at), item.starts_at))[:3]


def audit(actor, appointment, action):
    record_access(
        actor=actor, owner_id=appointment.patient_id, action=action,
        object_type="appointment", object_id=appointment.pk,
    )


def lock_patient(patient):
    get_user_model().objects.select_for_update().only("id").get(pk=patient.pk)


def lock_slot(slot_id, *, clinic_id=None):
    slots = visible_slots().select_for_update(of=("self",)).filter(pk=slot_id)
    if clinic_id is not None:
        slots = slots.filter(doctor__clinic_id=clinic_id)
    slot = slots.select_related("doctor").first()
    if slot is None:
        raise NotFound()
    return slot


def active_conflicts(patient, slot, now, *, replacing=None):
    related = Appointment.objects.filter(
        Q(slot=slot) | Q(patient=patient, starts_at=slot.starts_at),
        state__in=[State.HELD, State.CONFIRMED, State.ARRIVED],
    ).exclude(pk=replacing)
    expired = list(related.filter(state=State.HELD, hold_until__lte=now)
                   .select_for_update().order_by("pk"))
    for appointment in expired:
        appointment.state = State.EXPIRED
        appointment.save(update_fields=["state"])
        AuditEvent.objects.create(
            actor_id=0, owner_id=appointment.patient_id, action="booking_expired",
            object_type="appointment", object_id=str(appointment.pk),
        )
    return related


@transaction.atomic
def hold_slot(patient, slot_id):
    lock_patient(patient)
    slot = lock_slot(slot_id)
    now = timezone.now()
    if slot.starts_at <= now:
        raise BookingConflict("slot_started", alternatives(slot, patient, now))
    conflicts = active_conflicts(patient, slot, now)
    current = conflicts.filter(slot=slot, patient=patient, state=State.HELD).first()
    if current is not None:
        return current, False
    if conflicts.exists():
        raise BookingConflict("slot_unavailable", alternatives(slot, patient, now))
    appointment = Appointment.objects.create(
        patient=patient, slot=slot, starts_at=slot.starts_at, price_uzs=slot.price_uzs,
        hold_until=min(now + HOLD_LENGTH, slot.starts_at),
    )
    audit(patient, appointment, "booking_held")
    return appointment, True


@transaction.atomic
def confirm_hold(patient, hold_id, key):
    lock_patient(patient)
    receipt = Confirmation.objects.select_related("appointment").filter(patient=patient, key=key).first()
    if receipt is not None:
        if receipt.appointment_id != hold_id:
            raise BookingConflict("idempotency_key_reused")
        return receipt.appointment, False
    appointment = Appointment.objects.select_for_update(of=("self",)).filter(
        pk=hold_id, patient=patient, slot__doctor__license_verified=True,
        slot__doctor__clinic__verified=True,
    ).first()
    if appointment is None:
        raise NotFound()
    if appointment.state != State.HELD or appointment.hold_until <= timezone.now():
        raise BookingConflict("hold_unavailable")
    appointment.state = State.CONFIRMED
    appointment.save(update_fields=["state"])
    Confirmation.objects.create(patient=patient, key=key, appointment=appointment)
    audit(patient, appointment, "booking_confirmed")
    return appointment, True


@transaction.atomic
def change_appointment(actor, appointments, pk, action, slot_id=None, cancellation_reason=""):
    # The scoped lookup happens before locking a patient's user row.
    patient_id = appointments.filter(pk=pk).values_list("patient_id", flat=True).first()
    if patient_id is None:
        raise NotFound()
    patient = get_user_model().objects.select_for_update().only("id").get(pk=patient_id)
    # Slot acquisition follows the same order as hold_slot.
    slot = lock_slot(slot_id) if action == "reschedule" else None
    appointment = appointments.select_for_update(of=("self",)).filter(pk=pk).first()
    if appointment is None:
        raise NotFound()
    now = timezone.now()
    if action == "reschedule":
        return reschedule(actor, patient, appointment, slot, now)

    transitions = {
        "cancel": ({State.HELD, State.CONFIRMED}, State.CANCELLED),
        "arrive": ({State.CONFIRMED}, State.ARRIVED),
        "complete": ({State.ARRIVED}, State.COMPLETED),
        "no_show": ({State.CONFIRMED}, State.NO_SHOW),
    }
    allowed, destination = transitions[action]
    if appointment.state == destination:
        return appointment
    if appointment.state == State.HELD and appointment.hold_until <= now:
        raise BookingConflict("hold_unavailable")
    if appointment.state not in allowed:
        raise BookingConflict("invalid_transition")
    if action == "no_show" and appointment.starts_at > now:
        raise BookingConflict("appointment_not_started")
    appointment.state = destination
    fields = ["state"]
    if action == "cancel":
        appointment.cancelled_by = account_role(actor)
        appointment.cancellation_reason = cancellation_reason
        fields.extend(["cancelled_by", "cancellation_reason"])
    appointment.save(update_fields=fields)
    audit(actor, appointment, "booking_" + destination)
    return appointment


def reschedule(actor, patient, appointment, slot, now):
    if appointment.state == State.RESCHEDULED and appointment.replacement.slot_id == slot.pk:
        return appointment.replacement
    if appointment.state != State.CONFIRMED or appointment.starts_at <= now:
        raise BookingConflict("invalid_transition")
    if slot.pk == appointment.slot_id:
        return appointment
    if slot.starts_at <= now or active_conflicts(patient, slot, now, replacing=appointment.pk).exists():
        raise BookingConflict("slot_unavailable", alternatives(slot, patient, now, replacing=appointment.pk))
    appointment.state = State.RESCHEDULED
    appointment.save(update_fields=["state"])
    replacement = Appointment.objects.create(
        patient=patient, slot=slot, starts_at=slot.starts_at, price_uzs=slot.price_uzs,
        state=State.CONFIRMED, hold_until=now,
    )
    appointment.replacement = replacement
    appointment.save(update_fields=["replacement"])
    audit(actor, appointment, "booking_rescheduled")
    audit(actor, replacement, "booking_confirmed")
    return replacement
