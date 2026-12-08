from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone

from access.services import account_role
from appointments.models import Appointment

from .models import Preference, ReminderDelivery


TASHKENT = ZoneInfo("Asia/Tashkent")
DAILY_LIMIT = 3


def preferences(user):
    return Preference.objects.filter(user=user).first() or Preference(user=user)


def after_quiet_hours(instant, settings):
    local = instant.astimezone(TASHKENT)
    start, end = settings.quiet_start, settings.quiet_end
    clock = local.time()
    if start < end and start <= clock < end:
        return datetime.combine(local.date(), end, tzinfo=TASHKENT)
    if start > end:
        if clock >= start:
            return datetime.combine(local.date() + timedelta(days=1), end, tzinfo=TASHKENT)
        if clock < end:
            return datetime.combine(local.date(), end, tzinfo=TASHKENT)
    return instant


def upcoming(now):
    return Appointment.objects.filter(state=Appointment.State.CONFIRMED, starts_at__gt=now,
                                      starts_at__lte=now + timedelta(days=1))


@transaction.atomic
def release_reminders(patient_id):
    # Preference updates and appointment changes use the same patient row lock.
    patient = get_user_model().objects.select_for_update().filter(pk=patient_id).first()
    if patient is None or account_role(patient) != "patient":
        return [], 0
    settings = preferences(patient)
    if not settings.in_app:
        return [], 0

    now = timezone.now()
    today = now.astimezone(TASHKENT).date()
    midnight = datetime.combine(today, time.min, tzinfo=TASHKENT)
    visits = {visit.pk: visit for visit in upcoming(now).filter(patient=patient).select_related("slot__doctor__clinic")}
    if not visits:
        return [], 0

    deliveries = ReminderDelivery.objects.filter(appointment__patient=patient)
    credits = DAILY_LIMIT - deliveries.filter(
        released_at__gte=midnight, released_at__lt=midnight + timedelta(days=1),
    ).count()
    known = {(item.appointment_id, item.offset_hours): item for item in deliveries.filter(appointment_id__in=visits)}
    visible = {
        item.appointment_id: item
        for item in sorted(known.values(), key=lambda item: -item.offset_hours)
        if item.released_at >= midnight
    }
    created = 0
    if credits > 0 and after_quiet_hours(now, settings) <= now:
        due = []
        for visit in visits.values():
            for offset in (2, 24):
                release = after_quiet_hours(visit.starts_at - timedelta(hours=offset), settings)
                if release <= now and release.astimezone(TASHKENT).date() == today:
                    if (visit.pk, offset) not in known:
                        due.append((release, visit.starts_at, offset, visit.pk))
                    break
        for release, _, offset, visit_id in sorted(due)[:credits]:
            visible[visit_id] = deliveries.create(appointment_id=visit_id, offset_hours=offset,
                                                 scheduled_for=release, released_at=now)
            created += 1
    ordered = sorted(visible.values(), key=lambda item: (
        item.scheduled_for, visits[item.appointment_id].starts_at, item.appointment_id,
    ))
    return [(item, visits[item.appointment_id]) for item in ordered], created


def release_due_batch(batch_size):
    """Scan the next 24 hours in bounded pages and return operational counts only."""
    if batch_size < 1:
        raise ValueError("batch_size must be positive")
    candidates = upcoming(timezone.now()).filter(patient__is_active=True).exclude(patient__preference__in_app=False)
    last_id = total = released = 0
    while True:
        ids = list(candidates.filter(patient_id__gt=last_id).order_by("patient_id")
                   .values_list("patient_id", flat=True).distinct()[:batch_size])
        if not ids:
            return total, released
        for patient_id in ids:
            _, created = release_reminders(patient_id)
            released += created
        total += len(ids)
        last_id = ids[-1]
