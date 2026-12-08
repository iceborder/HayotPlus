import re
from datetime import timedelta

import pyotp
from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from django.utils.crypto import constant_time_compare, salted_hmac
from rest_framework.authentication import SessionAuthentication
from rest_framework.exceptions import PermissionDenied
from rest_framework_simplejwt.authentication import JWTAuthentication

from .models import StaffTotpState


STAFF_GROUPS = frozenset({"doctor", "clinic", "operator", "catalog-admin"})
STAFF_SESSION_KEY = "staff_totp_marker"
STAFF_SESSION_AGE = timedelta(hours=8)
FAILURE_LIMIT = 5
LOCK_PERIOD = timedelta(minutes=5)


def requires_staff_totp(user):
    return user.is_staff or user.is_superuser or user.groups.filter(name__in=STAFF_GROUPS).exists()


def staff_secret(user):
    return settings.HAYOTPLUS_STAFF_TOTP.get(user.get_username())


def staff_marker(user, secret):
    value = f"{user.pk}:{user.get_username()}:{secret}"
    return salted_hmac("hayotplus.staff-session", value, algorithm="sha256").hexdigest()


@transaction.atomic
def verify_staff_totp(user, secret, supplied):
    get_user_model().objects.select_for_update().only("id").get(pk=user.pk)
    state, _ = StaffTotpState.objects.get_or_create(user=user)
    now = timezone.now()
    if state.locked_until is not None:
        if state.locked_until > now:
            return False
        state.failures = 0
        state.locked_until = None
    if isinstance(supplied, str) and re.fullmatch(r"[0-9]{6}", supplied):
        totp = pyotp.TOTP(secret)
        for step_offset in (0, -1):
            step = totp.timecode(now) + step_offset
            if step > state.last_step and constant_time_compare(totp.generate_otp(step), supplied):
                state.last_step = step
                state.failures = 0
                state.save(update_fields=["last_step", "failures", "locked_until"])
                return True
    state.failures += 1
    if state.failures >= FAILURE_LIMIT:
        state.locked_until = now + LOCK_PERIOD
    state.save(update_fields=["failures", "locked_until"])
    return False


class StaffSessionAuthentication(SessionAuthentication):
    def authenticate(self, request):
        credentials = super().authenticate(request)
        if credentials is None:
            return None
        user, _ = credentials
        if requires_staff_totp(user):
            secret = staff_secret(user)
            marker = request.session.get(STAFF_SESSION_KEY, "")
            if secret is None or not constant_time_compare(marker, staff_marker(user, secret)):
                raise PermissionDenied()
        return credentials


class PatientJWTAuthentication(JWTAuthentication):
    def get_user(self, validated_token):
        user = super().get_user(validated_token)
        if requires_staff_totp(user):
            raise PermissionDenied()
        return user
