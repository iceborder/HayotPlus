"""Database-backed, atomic limits before expensive password verification."""
from datetime import timedelta
from math import ceil

from django.db import transaction
from django.utils import timezone
from django.utils.crypto import salted_hmac
from rest_framework.exceptions import Throttled

from .models import AuthAttemptWindow

WINDOW = timedelta(minutes=5)
ACCOUNT_LIMIT = 10
ADDRESS_LIMIT = 60


@transaction.atomic
def reserve_attempt(scope, subject, limit, window=WINDOW):
    key = salted_hmac("hayotplus.auth-throttle." + scope, subject, algorithm="sha256").hexdigest()
    # get_or_create handles competing inserts; the row lock serializes the counter.
    state, _ = AuthAttemptWindow.objects.get_or_create(key=key)
    state = AuthAttemptWindow.objects.select_for_update().get(pk=state.pk)
    now = timezone.now()
    if state.started_at + window <= now:
        state.started_at = now
        state.attempts = 0
    if state.attempts >= limit:
        raise Throttled(wait=max(1, ceil((state.started_at + window - now).total_seconds())))
    state.attempts += 1
    state.save(update_fields=["started_at", "attempts"])


def limit_password_login(request, username):
    # Never trust a client-supplied X-Forwarded-For header. Proxy policy is a deployment concern.
    reserve_attempt("password-address", request.META.get("REMOTE_ADDR", "unknown"), ADDRESS_LIMIT)
    reserve_attempt("password-account", username.casefold(), ACCOUNT_LIMIT)
