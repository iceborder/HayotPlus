from datetime import time
from uuid import uuid4

from django.conf import settings
from django.db import models
from django.utils import timezone


class Preference(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    in_app = models.BooleanField(default=True)
    quiet_start = models.TimeField(default=time(22))
    quiet_end = models.TimeField(default=time(7))


class ReminderDelivery(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid4, editable=False)
    appointment = models.ForeignKey("appointments.Appointment", on_delete=models.CASCADE)
    offset_hours = models.PositiveSmallIntegerField()
    scheduled_for = models.DateTimeField()
    released_at = models.DateTimeField()
    presented_at = models.DateTimeField(null=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["appointment", "offset_hours"], name="reminder_one_delivery_per_offset"),
            models.CheckConstraint(condition=models.Q(offset_hours__in=[2, 24]), name="reminder_supported_offsets"),
        ]


class Broadcast(models.Model):
    class State(models.TextChoices):
        DRAFT = "draft"
        APPROVED = "approved"
        REJECTED = "rejected"

    original_text = models.TextField(max_length=4000)
    source_url = models.URLField(max_length=400)
    district = models.SlugField(max_length=24, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    issued_at = models.DateTimeField(default=timezone.now)
    valid_until = models.DateTimeField()
    state = models.CharField(max_length=10, choices=State, default=State.DRAFT)
    decided_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, related_name="broadcast_decisions",
    )
    decided_at = models.DateTimeField(null=True)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=models.Q(valid_until__gt=models.F("issued_at")),
                                   name="notification_broadcast_duration"),
        ]


class BroadcastFeedback(models.Model):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    broadcast = models.ForeignKey(Broadcast, on_delete=models.CASCADE)
    useful = models.BooleanField()

    class Meta:
        constraints = [models.UniqueConstraint(fields=["owner", "broadcast"], name="broadcast_feedback_owner_key")]
