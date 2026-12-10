import re
import secrets
from datetime import timedelta
from uuid import uuid4

from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import check_password, make_password
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.exceptions import APIException, NotFound, PermissionDenied, ValidationError
from rest_framework_simplejwt.tokens import RefreshToken

from .models import MEASUREMENTS_READ, AuditEvent, ConsentGrant, OtpChallenge, PhoneIdentity
from .sms import get_sms_adapter
from .staff_auth import STAFF_GROUPS, requires_staff_totp


# Local, reversible MVP assumptions. The TZ requires these controls but does not approve numeric values.
OTP_LIFETIME = timedelta(minutes=5)
OTP_RESEND_COOLDOWN = timedelta(seconds=60)
OTP_REQUEST_WINDOW = timedelta(hours=1)
OTP_MAX_REQUESTS_PER_WINDOW = 5
OTP_MAX_ATTEMPTS = 5
OTP_CODE_LENGTH = 6


class GrantConflict(APIException):
    status_code = 409
    default_detail = "A current grant already covers this scope."
    default_code = "grant_exists"


class OtpRateLimited(APIException):
    status_code = 429
    default_detail = "OTP request limit reached."
    default_code = "otp_rate_limited"


def normalize_phone(raw):
    raw = str(raw)
    if re.fullmatch(r"[0-9+() \-]+", raw) is None:
        raise ValidationError({"phone": "invalid_phone"})
    digits = re.sub(r"\D", "", raw)
    if len(digits) == 9:
        digits = "998" + digits
    if re.fullmatch(r"998\d{9}", digits) is None:
        raise ValidationError({"phone": "invalid_phone"})
    return digits


def _locked_identity(phone):
    identity = PhoneIdentity.objects.select_for_update().filter(phone=phone).first()
    if identity is not None:
        return identity, False
    try:
        with transaction.atomic():
            user = get_user_model().objects.create_user(username=f"phone-{uuid4().hex}", is_active=False)
            return PhoneIdentity.objects.create(user=user, phone=phone), True
    except IntegrityError:
        return PhoneIdentity.objects.select_for_update().get(phone=phone), False


@transaction.atomic
def request_otp(phone):
    identity, created = _locked_identity(phone)
    now = timezone.now()
    recent = OtpChallenge.objects.filter(identity=identity, created_at__gte=now - OTP_REQUEST_WINDOW)
    latest = recent.order_by("-created_at").first()
    if latest and now - latest.created_at < OTP_RESEND_COOLDOWN:
        raise OtpRateLimited()
    if recent.count() >= OTP_MAX_REQUESTS_PER_WINDOW:
        raise OtpRateLimited()

    OtpChallenge.objects.filter(
        identity=identity, used_at__isnull=True, invalidated_at__isnull=True
    ).update(invalidated_at=now)
    code = f"{secrets.randbelow(10 ** OTP_CODE_LENGTH):0{OTP_CODE_LENGTH}d}"
    challenge = OtpChallenge.objects.create(
        identity=identity,
        code_hash=make_password(code),
        created_at=now,
        expires_at=now + OTP_LIFETIME,
    )
    get_sms_adapter().send_otp(phone=phone, code=code)
    return challenge, created


def _invalid_otp():
    return ValidationError({"code": "invalid_or_expired_otp"})


def consume_otp(*, challenge_id, phone, code):
    invalid = False
    with transaction.atomic():
        identity = PhoneIdentity.objects.select_for_update().filter(phone=phone).first()
        if identity is None or identity.web_password_enabled:
            raise _invalid_otp()
        challenge = OtpChallenge.objects.select_for_update().filter(pk=challenge_id, identity=identity).first()
        now = timezone.now()
        if (
            challenge is None
            or challenge.used_at is not None
            or challenge.invalidated_at is not None
            or challenge.expires_at <= now
        ):
            raise _invalid_otp()
        if challenge.attempts >= OTP_MAX_ATTEMPTS:
            raise OtpRateLimited()
        if not check_password(code, challenge.code_hash):
            challenge.attempts += 1
            fields = ["attempts"]
            if challenge.attempts >= OTP_MAX_ATTEMPTS:
                challenge.invalidated_at = now
                fields.append("invalidated_at")
            challenge.save(update_fields=fields)
            invalid = True
        else:
            user = get_user_model().objects.select_for_update().get(pk=identity.user_id)
            if requires_staff_totp(user) or (not user.is_active and identity.verified_at is not None):
                raise _invalid_otp()
            challenge.used_at = now
            challenge.save(update_fields=["used_at"])
            created = identity.verified_at is None
            if not user.is_active:
                user.is_active = True
                user.save(update_fields=["is_active"])
            if created:
                identity.verified_at = now
                identity.save(update_fields=["verified_at"])
            record_access(actor=user, owner_id=user.pk, action="login", object_type="auth")
    if invalid:
        raise _invalid_otp()
    return user, created


def verify_otp(*, challenge_id, phone, code):
    user, created = consume_otp(challenge_id=challenge_id, phone=phone, code=code)
    refresh = RefreshToken.for_user(user)
    return user, str(refresh.access_token), str(refresh), created


def account_role(user):
    if not user.is_active or user.is_staff or user.is_superuser:
        return "restricted"
    groups = set(user.groups.values_list("name", flat=True))
    if groups == {"doctor"}:
        return "doctor"
    if len(groups) == 1 and groups <= STAFF_GROUPS:
        return next(iter(groups))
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
