from uuid import uuid4

from django.conf import settings
from django.db import models


class Clinic(models.Model):
    name = models.CharField(max_length=120)
    address = models.CharField(max_length=200)
    district = models.SlugField(max_length=48)
    verified = models.BooleanField(default=False)
    synthetic = models.BooleanField(default=False)
    draft_id = models.UUIDField(null=True, unique=True, editable=False)
    staff = models.ManyToManyField(settings.AUTH_USER_MODEL, related_name="booking_clinics", blank=True)
    latitude = models.DecimalField(max_digits=8, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=(
                models.Q(latitude__isnull=True, longitude__isnull=True)
                | models.Q(latitude__isnull=False, longitude__isnull=False,
                           latitude__gte=-90, latitude__lte=90, longitude__gte=-180, longitude__lte=180)
            ), name="booking_clinic_geo_pair"),
        ]


class DistrictReference(models.Model):
    district = models.SlugField(max_length=48, primary_key=True)
    latitude = models.DecimalField(max_digits=8, decimal_places=6)
    longitude = models.DecimalField(max_digits=9, decimal_places=6)
    source = models.CharField(max_length=200)
    synthetic = models.BooleanField(default=False)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=models.Q(latitude__gte=-90, latitude__lte=90, longitude__gte=-180, longitude__lte=180),
                name="booking_district_geo_range",
            ),
        ]

class Doctor(models.Model):
    clinic = models.ForeignKey(Clinic, on_delete=models.PROTECT, related_name="doctors")
    name = models.CharField(max_length=120)
    specialty = models.SlugField(max_length=48)
    languages = models.JSONField(default=list)
    license_verified = models.BooleanField(default=False)
    draft_id = models.UUIDField(null=True, unique=True, editable=False)


class CatalogVerification(models.Model):
    kind = models.CharField(max_length=10)
    entity_id = models.PositiveBigIntegerField()
    reference = models.CharField(max_length=120)
    source_url = models.URLField(max_length=400)
    audit = models.OneToOneField("access.AuditEvent", on_delete=models.PROTECT)

    class Meta:
        indexes = [models.Index(fields=["kind", "entity_id", "-id"])]


class Slot(models.Model):
    doctor = models.ForeignKey(Doctor, on_delete=models.PROTECT, related_name="slots")
    starts_at = models.DateTimeField()
    price_uzs = models.PositiveIntegerField()
    is_open = models.BooleanField(default=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["doctor", "starts_at"], name="booking_doctor_slot"),
        ]


class Appointment(models.Model):
    class State(models.TextChoices):
        HELD = "held"
        CONFIRMED = "confirmed"
        EXPIRED = "expired"
        CANCELLED = "cancelled"
        RESCHEDULED = "rescheduled"
        ARRIVED = "arrived"
        COMPLETED = "completed"
        NO_SHOW = "no_show"

    class CancellationReason(models.TextChoices):
        SCHEDULE_CHANGED = "schedule_changed"
        SERVICE_UNAVAILABLE = "service_unavailable"
        NO_LONGER_NEEDED = "no_longer_needed"
        OTHER = "other"

    class CancelledBy(models.TextChoices):
        PATIENT = "patient"
        CLINIC = "clinic"

    id = models.UUIDField(primary_key=True, default=uuid4, editable=False)
    patient = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    slot = models.ForeignKey(Slot, on_delete=models.PROTECT, related_name="appointments")
    starts_at = models.DateTimeField()
    price_uzs = models.PositiveIntegerField()
    state = models.CharField(max_length=16, choices=State, default=State.HELD)
    hold_until = models.DateTimeField()
    cancellation_reason = models.CharField(max_length=24, choices=CancellationReason, blank=True, default="")
    cancelled_by = models.CharField(max_length=8, choices=CancelledBy, blank=True, default="")
    replacement = models.OneToOneField(
        "self", null=True, on_delete=models.PROTECT, related_name="previous_appointment",
    )

    class Meta:
        indexes = [models.Index(fields=["starts_at", "patient"], condition=models.Q(state="confirmed"),
                                name="booking_reminder_due_idx")]
        constraints = [
            models.UniqueConstraint(
                fields=["slot"], condition=models.Q(state__in=["held", "confirmed", "arrived"]),
                name="booking_unique_active_slot",
            ),
            models.UniqueConstraint(
                fields=["patient", "starts_at"],
                condition=models.Q(state__in=["held", "confirmed", "arrived"]),
                name="booking_unique_active_patient_time",
            ),
        ]


class Confirmation(models.Model):
    patient = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    key = models.CharField(max_length=128)
    appointment = models.OneToOneField(Appointment, on_delete=models.PROTECT)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["patient", "key"], name="booking_unique_confirm_key"),
        ]


class RescheduleOffer(models.Model):
    class State(models.TextChoices):
        PENDING = "pending"
        ACCEPTED = "accepted"
        DECLINED = "declined"
        WITHDRAWN = "withdrawn"
        EXPIRED = "expired"

    id = models.UUIDField(primary_key=True, default=uuid4, editable=False)
    appointment = models.ForeignKey(Appointment, on_delete=models.PROTECT, related_name="reschedule_offers")
    slot = models.ForeignKey(Slot, on_delete=models.PROTECT)
    key = models.CharField(max_length=128)
    starts_at = models.DateTimeField()
    price_uzs = models.PositiveIntegerField()
    expires_at = models.DateTimeField()
    state = models.CharField(max_length=12, choices=State, default=State.PENDING)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["appointment", "key"], name="booking_offer_replay_key"),
            models.UniqueConstraint(fields=["appointment"], condition=models.Q(state="pending"),
                                    name="booking_one_pending_offer"),
        ]
