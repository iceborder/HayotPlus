from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.exceptions import APIException, NotFound, PermissionDenied, ValidationError

from .models import MEASUREMENTS_READ, AuditEvent, ConsentGrant


class GrantConflict(APIException):
    status_code = 409
    default_detail = "A current grant already covers this scope."
    default_code = "grant_exists"


def account_role(user):
    if not user.is_active or user.is_staff or user.is_superuser:
        return "restricted"
    groups = set(user.groups.values_list("name", flat=True))
    if groups == {"doctor"}:
        return "doctor"
    if not groups or groups == {"patient"}:
        return "patient"
    return "restricted"


def require_patient(actor):
    if account_role(actor) != "patient":
        raise PermissionDenied()


def record_access(*, actor, owner_id, action, object_type, object_id=None, consent=None):
    return AuditEvent.objects.create(
        actor_id=actor.pk,
        owner_id=owner_id,
        action=action,
        object_type=object_type,
        object_id=None if object_id is None else str(object_id),
        consent=consent,
    )


def authorize_measurement_read(actor, owner_id, object_type="measurement", object_id=None):
    """Check the current DB grant on every request. Call outside any rollback-on-denial block."""
    role = account_role(actor)
    if actor.pk == owner_id and role == "patient":
        return None
    grant = None
    if role == "doctor":
        grant = ConsentGrant.objects.filter(
            owner_id=owner_id, grantee=actor, scope=MEASUREMENTS_READ
        ).order_by("-id").first()
        if grant and grant.current and grant.revoked_at is None and grant.expires_at > timezone.now():
            return grant
    record_access(
        actor=actor, owner_id=owner_id, action="denied", object_type=object_type, object_id=object_id, consent=grant
    )
    if grant:
        raise PermissionDenied("Access is no longer available.")
    raise NotFound()


@transaction.atomic
def grant_access(owner, grantee_id, scope, expires_at):
    get_user_model().objects.select_for_update().get(pk=owner.pk)
    grantee = get_user_model().objects.filter(pk=grantee_id).first()
    if grantee is None or account_role(grantee) != "doctor":
        raise ValidationError({"grantee_id": "Select an active doctor."})
    now = timezone.now()
    if expires_at <= now:
        raise ValidationError({"expires_at": "Choose a future expiry."})
    current = ConsentGrant.objects.filter(owner=owner, grantee=grantee, scope=scope, current=True)
    if current.filter(expires_at__gt=now).exists():
        raise GrantConflict()
    current.update(current=False)
    try:
        with transaction.atomic():
            grant = ConsentGrant.objects.create(
                owner=owner, grantee=grantee, scope=scope, created_at=now, expires_at=expires_at
            )
    except IntegrityError:
        if current.exists():
            raise GrantConflict() from None
        raise
    record_access(actor=owner, owner_id=owner.pk, action="create", object_type="consent", object_id=grant.pk, consent=grant)
    return grant


def revoke_access(owner, grant_id):
    with transaction.atomic():
        grant = ConsentGrant.objects.select_for_update().filter(pk=grant_id, owner=owner).first()
        if grant is not None:
            if grant.revoked_at is None:
                grant.revoked_at = timezone.now()
                grant.current = False
                grant.save(update_fields=["revoked_at", "current"])
                record_access(actor=owner, owner_id=owner.pk, action="revoke", object_type="consent", object_id=grant.pk, consent=grant)
            return
    record_access(actor=owner, owner_id=owner.pk, action="denied", object_type="consent", object_id=grant_id)
    raise NotFound()
