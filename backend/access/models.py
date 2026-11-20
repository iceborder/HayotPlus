from django.conf import settings
from django.db import models
from django.utils import timezone


MEASUREMENTS_READ = "measurements:read"


class ConsentGrant(models.Model):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="given_grants")
    grantee = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="received_grants")
    scope = models.CharField(max_length=40)
    created_at = models.DateTimeField(default=timezone.now)
    expires_at = models.DateTimeField()
    revoked_at = models.DateTimeField(null=True)
    # An expired grant keeps its original expiry when a replacement takes its place.
    current = models.BooleanField(default=True)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=models.Q(scope=MEASUREMENTS_READ), name="access_known_scope"),
            models.CheckConstraint(condition=~models.Q(owner=models.F("grantee")), name="access_distinct_accounts"),
            models.CheckConstraint(condition=models.Q(expires_at__gt=models.F("created_at")), name="access_grant_duration"),
            models.UniqueConstraint(
                fields=["owner", "grantee", "scope"], condition=models.Q(current=True), name="access_one_current_grant"
            ),
        ]


class AuditEvent(models.Model):
    actor_id = models.PositiveBigIntegerField()
    # A denied attempt may target a nonexistent owner. Never include the request body.
    owner_id = models.PositiveBigIntegerField()
    action = models.CharField(max_length=24)
    object_type = models.CharField(max_length=40)
    object_id = models.CharField(max_length=64, null=True)
    consent = models.ForeignKey(ConsentGrant, null=True, on_delete=models.PROTECT)
    at = models.DateTimeField(default=timezone.now)

    class Meta:
        indexes = [models.Index(fields=["owner_id", "-id"], name="access_audit_owner_idx")]
