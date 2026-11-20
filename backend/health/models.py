import uuid

from django.conf import settings
from django.db import models


class Measurement(models.Model):
    class Kind(models.TextChoices):
        BLOOD_PRESSURE = "blood_pressure"
        PULSE = "pulse"
        GLUCOSE = "glucose"
        TEMPERATURE = "temperature"
        WEIGHT = "weight"
        SPO2 = "spo2"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    client_id = models.UUIDField()
    type = models.CharField(max_length=16, choices=Kind.choices)
    unit = models.CharField(max_length=8)
    source = models.CharField(max_length=8, default="manual", editable=False)
    measured_at = models.DateTimeField()
    value = models.DecimalField(max_digits=8, decimal_places=2, null=True)
    systolic = models.PositiveSmallIntegerField(null=True)
    diastolic = models.PositiveSmallIntegerField(null=True)
    pulse = models.PositiveSmallIntegerField(null=True)
    confirmed = models.BooleanField(default=False)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["owner", "client_id"], name="health_owner_client_key"),
            models.CheckConstraint(
                condition=(
                    models.Q(type="blood_pressure", value__isnull=True,
                             systolic__isnull=False, diastolic__isnull=False)
                    | (
                        ~models.Q(type="blood_pressure")
                        & models.Q(value__isnull=False, systolic__isnull=True,
                                   diastolic__isnull=True, pulse__isnull=True)
                    )
                ),
                name="health_measurement_shape",
            ),
        ]
        indexes = [models.Index(fields=["owner", "-measured_at", "-id"], name="health_history_idx")]
