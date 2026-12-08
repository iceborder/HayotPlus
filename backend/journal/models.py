from uuid import uuid4

from django.conf import settings
from django.db import models


class Symptom(models.Model):
    class Kind(models.TextChoices):
        COUGH = "cough"
        HEADACHE = "headache"
        OTHER = "other"

    id = models.UUIDField(primary_key=True, default=uuid4, editable=False)
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    client_id = models.UUIDField()
    kind = models.CharField(max_length=12, choices=Kind.choices)
    severity = models.PositiveSmallIntegerField()
    occurred_at = models.DateTimeField()
    note = models.CharField(max_length=500, blank=True)

    class Meta:
        indexes = [models.Index(fields=["owner", "-occurred_at", "-id"], name="journal_symptom_owner_idx")]
        constraints = [
            models.UniqueConstraint(fields=["owner", "client_id"], name="journal_symptom_client_key"),
            models.CheckConstraint(condition=models.Q(severity__range=(1, 5)), name="journal_symptom_severity"),
            models.CheckConstraint(condition=models.Q(kind__in=("cough", "headache", "other")), name="journal_symptom_kind"),
        ]


class MedicalProfile(models.Model):
    class RiskGroup(models.TextChoices):
        CHILD = "child"
        OLDER_ADULT = "older_adult"
        PREGNANCY = "pregnancy"
        ASTHMA = "asthma"
        HEART = "heart"
        OUTDOOR_WORK = "outdoor_work"

    owner = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    conditions = models.CharField(max_length=500, blank=True)
    allergies = models.CharField(max_length=500, blank=True)
    medications = models.CharField(max_length=500, blank=True)
    risk_groups = models.JSONField(default=list, blank=True)
