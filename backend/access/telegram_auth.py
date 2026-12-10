import hashlib
import hmac
import json
import re
from datetime import timedelta
from urllib.parse import parse_qsl
from uuid import uuid4

from django.conf import settings
from django.contrib.auth import get_user_model, login
from django.db import IntegrityError, transaction
from django.utils import timezone
from django.views.decorators.cache import never_cache
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import Throttled
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from hayotplus.http import problem_response

from .models import TelegramIdentity
from .services import account_role, record_access
from .throttling import reserve_attempt


MAX_AGE_SECONDS = 300
FUTURE_TOLERANCE_SECONDS = 30
REPLAY_WINDOW = timedelta(seconds=MAX_AGE_SECONDS + FUTURE_TOLERANCE_SECONDS + 1)


def verified_telegram_identity(raw, bot_token):
    if not isinstance(raw, str) or not 1 <= len(raw) <= 8192:
        raise ValueError
    pairs = parse_qsl(raw, keep_blank_values=True, strict_parsing=True, errors="strict", max_num_fields=24)
    fields = dict(pairs)
    if len(fields) != len(pairs) or any(
        not re.fullmatch(r"[a-z_]+", key) or "\n" in value or "\r" in value
        for key, value in fields.items()
    ):
        raise ValueError
    supplied_hash = fields.pop("hash", "")
    if not re.fullmatch(r"[0-9a-f]{64}", supplied_hash):
        raise ValueError
    check = "\n".join(f"{key}={fields[key]}" for key in sorted(fields))
    secret = hmac.digest(b"WebAppData", bot_token.encode(), hashlib.sha256)
    expected = hmac.digest(secret, check.encode(), hashlib.sha256).hex()
    if not hmac.compare_digest(expected, supplied_hash):
        raise ValueError

    age = int(timezone.now().timestamp()) - int(fields["auth_date"])
    if not -FUTURE_TOLERANCE_SECONDS <= age <= MAX_AGE_SECONDS:
        raise ValueError
    user = json.loads(fields["user"])
    telegram_id = user.get("id") if isinstance(user, dict) else None
    if type(telegram_id) is not int or not 0 < telegram_id < 2**52:
        raise ValueError
    return telegram_id, supplied_hash


def get_or_create_telegram_user(telegram_id):
    identities = TelegramIdentity.objects.select_for_update()
    identity = identities.filter(telegram_id=telegram_id).first()
    if identity is not None:
        return identity.user, False
    try:
        with transaction.atomic():
            # create_user with no password creates an unusable password.
            user = get_user_model().objects.create_user(username=f"telegram-{uuid4().hex}")
            TelegramIdentity.objects.create(user=user, telegram_id=telegram_id)
    except IntegrityError:
        return identities.get(telegram_id=telegram_id).user, False
    return user, True


@never_cache
@api_view(["POST"])
@permission_classes([AllowAny])
def telegram_session(request):
    token = settings.HAYOTPLUS_BOT_TOKEN
    if not token:
        return problem_response(503, errors="telegram_unavailable")
    SessionAuthentication().enforce_csrf(request)
    if request.user.is_authenticated:
        return problem_response(409, errors="active_session")
    data = request.data
    if not isinstance(data, dict) or set(data) != {"init_data"}:
        return problem_response(400)
    try:
        telegram_id, digest = verified_telegram_identity(data["init_data"], token)
    except (KeyError, ValueError, RecursionError):
        return problem_response(403, errors="telegram_invalid")

    with transaction.atomic():
        try:
            reserve_attempt("telegram-payload", digest, 1, REPLAY_WINDOW)
        except Throttled:
            return problem_response(409, errors="telegram_reopen")
        user, created = get_or_create_telegram_user(telegram_id)
        if account_role(user) != "patient":
            return problem_response(403, errors="telegram_invalid")
        record_access(actor=user, owner_id=user.pk, action="register" if created else "login", object_type="telegram_session")
    login(request, user, backend="django.contrib.auth.backends.ModelBackend")
    return Response({"user_id": user.pk, "created": created})
