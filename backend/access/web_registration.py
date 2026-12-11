import re
from datetime import timedelta
from uuid import UUID, uuid4

from django.conf import settings
from django.contrib.auth import get_user_model, login
from django.contrib.auth.hashers import check_password, make_password
from django.contrib.auth.password_validation import validate_password
from django.contrib.sessions.models import Session
from django.core.exceptions import ValidationError as PasswordError
from django.db import IntegrityError, transaction
from django.utils import timezone
from django.utils.crypto import constant_time_compare, salted_hmac
from django.views.decorators.cache import never_cache
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from hayotplus.http import problem_response

from .models import PhoneIdentity, RegistrationBotHeartbeat, WebRegistration
from .services import OTP_MAX_ATTEMPTS, account_role, normalize_phone, record_access
from .throttling import limit_password_login, reserve_attempt


Stage = WebRegistration.Stage
REQUEST_LIFETIME = timedelta(minutes=15)
PASSWORD_LIFETIME = timedelta(minutes=10)
LOCALES = frozenset({'ru', 'uz-Latn', 'uz-Cyrl', 'en'})
LINK_STAGES = {Stage.CONTACT, Stage.SENDING, Stage.CODE, Stage.DELIVERY_FAILED}
PATIENT_BACKEND = 'django.contrib.auth.backends.ModelBackend'


def registration_bot_username():
    name = settings.HAYOTPLUS_REGISTRATION_BOT_USERNAME
    return name if re.fullmatch(r'[A-Za-z0-9_]{2,29}[Bb][Oo][Tt]', name) else ''


def digest(purpose, value):
    return salted_hmac(f'hayotplus.registration.{purpose}', str(value), algorithm='sha256').hexdigest()


def start_token(registration_id):
    return registration_id.hex + digest('start', registration_id.hex)[:32]


def start_request_id(token):
    if not re.fullmatch(r'[0-9a-f]{64}', token):
        return None
    registration_id = UUID(hex=token[:32])
    return registration_id if constant_time_compare(token, start_token(registration_id)) else None


def phone_value(raw):
    if not isinstance(raw, str) or not 9 <= len(raw.strip()) <= 24:
        raise ValidationError('invalid_phone')
    return normalize_phone(raw.strip())


def public_state(registration, username):
    if settings.HAYOTPLUS_REGISTRATION_WEBHOOK:
        from .registration_webhook import webhook_online

        online = webhook_online()
    else:
        online = RegistrationBotHeartbeat.objects.filter(
            pk=username.casefold(), polled_at__gt=timezone.now() - timedelta(seconds=90),
        ).exists()
    if registration is None or registration.stage == Stage.CANCELLED:
        return {'stage': 'phone', 'bot': username, 'bot_online': online}
    stage = registration.stage if registration.expires_at > timezone.now() else 'expired'
    if stage == 'expired' and registration.stage == Stage.CODE and registration.request_deadline > timezone.now():
        stage = 'code_expired'
    result = {'stage': stage, 'request_id': registration.pk, 'bot': username, 'bot_online': online,
              'expires_at': registration.expires_at}
    if stage in LINK_STAGES or stage == 'code_expired':
        result['telegram_url'] = f'https://t.me/{username}?start={start_token(registration.pk)}'
    return result


def close_registration(registration, stage):
    registration.stage = stage
    registration.phone = ''
    registration.telegram_chat = ''
    registration.code_hash = ''
    registration.issued_code_digests = []
    registration.save(update_fields=['stage', 'phone', 'telegram_chat', 'code_hash', 'issued_code_digests'])


@transaction.atomic
def begin_registration(session_key, phone, locale):
    # Serialize replacement requests from an established browser across workers.
    Session.objects.select_for_update().get(session_key=session_key)
    browser = digest('browser', session_key)
    WebRegistration.objects.filter(browser=browser).delete()
    deadline = timezone.now() + REQUEST_LIFETIME
    return WebRegistration.objects.create(browser=browser, phone=phone, locale=locale,
                                          request_deadline=deadline, expires_at=deadline)


def browser_registration(request, *, lock=False):
    key = request.session.session_key
    if not key:
        return None
    rows = WebRegistration.objects.select_for_update() if lock else WebRegistration.objects
    return rows.filter(browser=digest('browser', key)).first()


def matches_request(registration, data):
    return bool(registration and str(registration.pk) == data.get('request_id')
                and registration.expires_at > timezone.now())


def registration_unavailable():
    return problem_response(409, errors='registration_restart')


@never_cache
@api_view(['GET', 'POST'])
@authentication_classes([SessionAuthentication])
@permission_classes([AllowAny])
def web_registration(request):
    username = registration_bot_username()
    if not username:
        return problem_response(503, errors='registration_unavailable')
    if request.user.is_authenticated:
        return problem_response(409, errors='active_session')
    if request.method == 'GET':
        return Response(public_state(browser_registration(request), username))
    SessionAuthentication().enforce_csrf(request)
    data = request.data
    if not isinstance(data, dict) or set(data) != {'phone', 'locale'}:
        return problem_response(400)
    try:
        phone = phone_value(data['phone'])
    except ValidationError:
        return problem_response(400, errors='invalid_phone')
    locale = data['locale']
    if not isinstance(locale, str) or locale not in LOCALES:
        return problem_response(400)
    reserve_attempt('registration-address', request.META.get('REMOTE_ADDR', 'unknown'), 60)
    reserve_attempt('registration-phone', phone, 5, timedelta(hours=1))
    if request.session.session_key is None:
        request.session.create()
    try:
        registration = begin_registration(request.session.session_key, phone, locale)
    except Session.DoesNotExist:
        return registration_unavailable()
    return Response(public_state(registration, username), status=201)


@never_cache
@api_view(['POST'])
@authentication_classes([SessionAuthentication])
@permission_classes([AllowAny])
def registration_action(request, action):
    SessionAuthentication().enforce_csrf(request)
    username = registration_bot_username()
    if not username:
        return problem_response(503, errors='registration_unavailable')
    if request.user.is_authenticated:
        return problem_response(409, errors='active_session')
    data = request.data
    fields = {'verify': {'request_id', 'code'}, 'complete': {'request_id', 'password'}, 'cancel': {'request_id'}}
    if not isinstance(data, dict) or set(data) != fields[action]:
        return problem_response(400)
    with transaction.atomic():
        registration = browser_registration(request, lock=True)
        if action == 'cancel':
            if registration is not None:
                if str(registration.pk) != data['request_id']:
                    return registration_unavailable()
                close_registration(registration, Stage.CANCELLED)
            return Response(public_state(None, username))
        if not matches_request(registration, data):
            return registration_unavailable()
        if action == 'verify':
            return verify_code(registration, data['code'], username)
        user = complete_registration(registration, data['password'])
        if not isinstance(user, get_user_model()):
            return user
    login(request, user, backend=PATIENT_BACKEND)
    return Response({'user_id': user.pk}, status=201)


def verify_code(registration, code, username):
    if registration.stage == Stage.LOCKED:
        return problem_response(429, errors='registration_locked')
    if registration.stage != Stage.CODE:
        return problem_response(409, errors='code_unavailable')
    if not isinstance(code, str) or not re.fullmatch(r'[0-9]{6}', code):
        return problem_response(400, errors='invalid_code')
    if not check_password(digest('code', f'{registration.pk}:{code}'), registration.code_hash):
        registration.attempts += 1
        registration.save(update_fields=['attempts'])
        if registration.attempts >= OTP_MAX_ATTEMPTS:
            close_registration(registration, Stage.LOCKED)
            return problem_response(429, errors='registration_locked')
        return problem_response(400, errors='invalid_code')
    registration.stage = Stage.PASSWORD
    registration.expires_at = timezone.now() + PASSWORD_LIFETIME
    registration.code_hash = ''
    registration.issued_code_digests = []
    registration.telegram_chat = ''
    registration.save(update_fields=['stage', 'expires_at', 'code_hash', 'issued_code_digests', 'telegram_chat'])
    return Response(public_state(registration, username))


def complete_registration(registration, password):
    if registration.stage != Stage.PASSWORD:
        return registration_unavailable()
    if not isinstance(password, str) or not 12 <= len(password) <= 4096:
        return problem_response(400, errors='invalid_password')
    user = get_user_model()(username=f'web-{uuid4().hex}')
    try:
        validate_password(password, user)
    except PasswordError:
        return problem_response(400, errors='invalid_password')
    user.set_password(password)
    try:
        with transaction.atomic():
            user.save(force_insert=True)
            PhoneIdentity.objects.create(user=user, phone=registration.phone,
                                         verified_at=timezone.now(), web_password_enabled=True)
    except IntegrityError:
        if not PhoneIdentity.objects.filter(phone=registration.phone).exists():
            raise
        close_registration(registration, Stage.CONFLICT)
        return problem_response(409, errors='registration_conflict')
    close_registration(registration, Stage.COMPLETE)
    record_access(actor=user, owner_id=user.pk, action='register', object_type='web_session')
    return user


@never_cache
@api_view(['POST'])
@authentication_classes([SessionAuthentication])
@permission_classes([AllowAny])
def phone_login(request):
    SessionAuthentication().enforce_csrf(request)
    if request.user.is_authenticated:
        return problem_response(409, errors='active_session')
    data = request.data
    if not isinstance(data, dict) or set(data) != {'phone', 'password'}:
        return problem_response(400)
    password = data['password']
    if not isinstance(password, str) or not 1 <= len(password) <= 4096:
        return problem_response(400, errors='invalid_credentials')
    try:
        phone = phone_value(data['phone'])
    except ValidationError:
        return problem_response(403, errors='invalid_credentials')
    limit_password_login(request, phone)
    identity = PhoneIdentity.objects.select_related('user').filter(
        phone=phone, web_password_enabled=True, verified_at__isnull=False,
    ).first()
    if identity is None or not identity.user.has_usable_password():
        make_password(password)
        return problem_response(403, errors='invalid_credentials')
    user = identity.user
    if not user.check_password(password) or account_role(user) != 'patient':
        return problem_response(403, errors='invalid_credentials')
    login(request, user, backend=PATIENT_BACKEND)
    record_access(actor=user, owner_id=user.pk, action='login', object_type='web_session')
    return Response({'user_id': user.pk})
