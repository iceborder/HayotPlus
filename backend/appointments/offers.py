from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import NotFound

from access.services import record_access

from .models import RescheduleOffer
from .services import BookingConflict, State, available_slots, lock_slot, reschedule


def lock_appointment(scope, pk):
    patient_id = scope.filter(pk=pk).values_list("patient_id", flat=True).first()
    if patient_id is None:
        raise NotFound()
    patient = get_user_model().objects.select_for_update().only("id").get(pk=patient_id)
    appointment = scope.select_for_update(of=("self",)).select_related("slot__doctor").filter(pk=pk).first()
    if appointment is None:
        raise NotFound()
    return appointment, patient


def record_offer(actor, offer, action):
    record_access(actor=actor, owner_id=offer.appointment.patient_id,
                  action=action, object_type="reschedule_offer", object_id=offer.pk)


@transaction.atomic
def propose_offer(actor, scope, pk, slot_id, key):
    appointment, _ = lock_appointment(scope, pk)
    existing = appointment.reschedule_offers.filter(key=key).first()
    if existing is not None:
        if existing.slot_id != slot_id:
            raise BookingConflict("idempotency_key_reused")
        return existing, False
    slot = lock_slot(slot_id, clinic_id=appointment.slot.doctor.clinic_id)
    now = timezone.now()
    if appointment.state != State.CONFIRMED or appointment.starts_at <= now or appointment.slot_id == slot_id:
        raise BookingConflict("offer_unavailable")
    pending = appointment.reschedule_offers.filter(state=RescheduleOffer.State.PENDING)
    pending.filter(expires_at__lte=now).update(state=RescheduleOffer.State.EXPIRED)
    if pending.exists():
        raise BookingConflict("offer_already_pending")
    # The clinic sees its slot availability. Patient conflicts are checked at acceptance.
    if not available_slots(now).filter(pk=slot_id).exists():
        raise BookingConflict("slot_unavailable")
    offer = RescheduleOffer.objects.create(
        appointment=appointment, slot=slot, key=key, starts_at=slot.starts_at,
        price_uzs=slot.price_uzs, expires_at=min(appointment.starts_at, slot.starts_at),
    )
    record_offer(actor, offer, "offer_created")
    return offer, True


@transaction.atomic
def decide_offer(actor, scope, pk, offer_id, action):
    appointment, patient = lock_appointment(scope, pk)
    offer = appointment.reschedule_offers.filter(pk=offer_id).first()
    if offer is None:
        raise NotFound()
    destination = {
        "accept": RescheduleOffer.State.ACCEPTED,
        "decline": RescheduleOffer.State.DECLINED,
        "withdraw": RescheduleOffer.State.WITHDRAWN,
    }[action]
    if offer.state == destination:
        return offer
    now = timezone.now()
    if offer.state != RescheduleOffer.State.PENDING or appointment.state != State.CONFIRMED or offer.expires_at <= now:
        raise BookingConflict("offer_unavailable")
    if action == "accept":
        try:
            slot = lock_slot(offer.slot_id, clinic_id=appointment.slot.doctor.clinic_id)
        except NotFound as error:
            raise BookingConflict("offer_unavailable") from error
        if slot.starts_at != offer.starts_at or slot.price_uzs != offer.price_uzs:
            raise BookingConflict("offer_terms_changed")
        now = timezone.now()
        if offer.expires_at <= now:
            raise BookingConflict("offer_unavailable")
        reschedule(actor, patient, appointment, slot, now)
    offer.state = destination
    offer.save(update_fields=["state"])
    record_offer(actor, offer, "offer_" + destination)
    return offer
