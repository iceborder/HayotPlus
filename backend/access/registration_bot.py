import json
import secrets
from datetime import timedelta
from http.client import HTTPException
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from django.contrib.auth.hashers import make_password
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import Throttled, ValidationError

from .models import RegistrationBotUpdate, WebRegistration
from .services import OTP_LIFETIME, OTP_RESEND_COOLDOWN
from .throttling import reserve_attempt
from .web_registration import LINK_STAGES, Stage, digest, phone_value, start_request_id


COPY = {
    'ru': {
        'prompt': 'Для регистрации в HayotPlus поделитесь своим номером кнопкой ниже. Мы сверим его с номером, который вы ввели на сайте.',
        'share': 'Поделиться номером',
        'restart': 'Откройте свежую ссылку на бота со страницы регистрации HayotPlus.',
        'mismatch': 'Контакт не подошёл. Поделитесь своим номером кнопкой ниже и проверьте номер на сайте.',
        'wait': 'Используйте последний код. Чтобы запросить новый, подождите минуту и снова откройте ссылку с сайта.',
        'limited': 'Слишком много запросов кода. Попробуйте позже.',
        'code': 'Код регистрации HayotPlus: {code}. Он действует до 5 минут. Вернитесь на сайт и введите код в той же вкладке. Никому не сообщайте код.',
    },
    'uz-Latn': {
        'prompt': 'HayotPlus’da ro‘yxatdan o‘tish uchun pastdagi tugma orqali o‘z raqamingizni ulashing. Uni saytda kiritgan raqamingiz bilan solishtiramiz.',
        'share': 'Raqamni ulashish',
        'restart': 'HayotPlus ro‘yxatdan o‘tish sahifasidagi yangi bot havolasini oching.',
        'mismatch': 'Kontakt mos kelmadi. Tugma orqali o‘z raqamingizni ulashing va saytdagi raqamni tekshiring.',
        'wait': 'Oxirgi koddan foydalaning. Yangisini olish uchun bir daqiqa kuting va saytdagi havolani qayta oching.',
        'limited': 'Kod so‘rovlari juda ko‘p. Keyinroq urinib ko‘ring.',
        'code': 'HayotPlus ro‘yxatdan o‘tish kodi: {code}. Kod 5 daqiqagacha amal qiladi. Saytning o‘sha sahifasiga qaytib, kodni kiriting. Kodni hech kimga bermang.',
    },
    'uz-Cyrl': {
        'prompt': 'HayotPlus’да рўйхатдан ўтиш учун пастдаги тугма орқали ўз рақамингизни улашинг. Уни сайтда киритган рақамингиз билан солиштирамиз.',
        'share': 'Рақамни улашиш',
        'restart': 'HayotPlus рўйхатдан ўтиш саҳифасидаги янги бот ҳаволасини очинг.',
        'mismatch': 'Контакт мос келмади. Тугма орқали ўз рақамингизни улашинг ва сайтдаги рақамни текширинг.',
        'wait': 'Охирги коддан фойдаланинг. Янгисини олиш учун бир дақиқа кутинг ва сайтдаги ҳаволани қайта очинг.',
        'limited': 'Код сўровлари жуда кўп. Кейинроқ уриниб кўринг.',
        'code': 'HayotPlus рўйхатдан ўтиш коди: {code}. Код 5 дақиқагача амал қилади. Сайтнинг ўша саҳифасига қайтиб, кодни киритинг. Кодни ҳеч кимга берманг.',
    },
    'en': {
        'prompt': 'To register for HayotPlus, use the button below to share your own number. We’ll compare it with the number you entered on the website.',
        'share': 'Share my number',
        'restart': 'Open a fresh bot link from the HayotPlus registration page.',
        'mismatch': 'This contact could not be verified. Use the button below to share your own number and check the number on the site.',
        'wait': 'Use your last code. To request a new one, wait a minute and reopen the link from the site.',
        'limited': 'Too many code requests. Try again later.',
        'code': 'Your HayotPlus registration code is {code}. It works for up to 5 minutes. Return to the same browser tab to enter it. Keep your code private.',
    },
}


class BotApiError(Exception):
    def __init__(self, status=None):
        self.status = status


class TelegramBotApi:
    def __init__(self, token):
        self.url = f'https://api.telegram.org/bot{token}/'

    def call(self, method, **data):
        request = Request(self.url + method, data=json.dumps(data).encode(),
                          headers={'Content-Type': 'application/json'})
        try:
            with urlopen(request, timeout=40 if method == 'getUpdates' else 8) as response:
                payload = json.load(response)
        except HTTPError as exc:
            raise BotApiError(exc.code) from None
        except (URLError, HTTPException, TimeoutError, ValueError):
            raise BotApiError() from None
        if not isinstance(payload, dict) or not payload.get('ok') or 'result' not in payload:
            raise BotApiError()
        return payload['result']


def send(api, chat, text, **options):
    try:
        api.call('sendMessage', chat_id=chat, text=text, **options)
        return True
    except BotApiError:
        return False


def prompt(api, chat, labels, key='prompt'):
    return send(api, chat, labels[key], reply_markup={
        'keyboard': [[{'text': labels['share'], 'request_contact': True}]],
        'resize_keyboard': True, 'one_time_keyboard': True,
    })


def private_sender(message):
    chat = message.get('chat', {})
    sender = message.get('from', {})
    sender_id = sender.get('id')
    if (chat.get('type') == 'private' and type(sender_id) is int and sender_id > 0
            and chat.get('id') == sender_id and sender.get('is_bot') is False
            and not any(field in message for field in ('forward_origin', 'via_bot', 'sender_chat', 'is_automatic_forward'))):
        return sender_id
    return None


def bind_chat(registration_id, chat_key, message_id):
    with transaction.atomic():
        registration = WebRegistration.objects.select_for_update().filter(pk=registration_id).first()
        if (not registration or registration.stage not in LINK_STAGES
                or registration.request_deadline <= timezone.now()
                or registration.telegram_chat not in {'', chat_key}):
            return None
        WebRegistration.objects.filter(telegram_chat=chat_key).exclude(pk=registration.pk).update(telegram_chat='')
        registration.telegram_chat = chat_key
        registration.start_message_id = message_id
        registration.save(update_fields=['telegram_chat', 'start_message_id'])
        return registration


def accepts_contact(contact, chat, expected_phone):
    if not isinstance(contact, dict) or type(contact.get('user_id')) is not int or contact['user_id'] != chat:
        return False
    try:
        return phone_value(contact.get('phone_number')) == expected_phone
    except ValidationError:
        return False


@transaction.atomic
def prepare_code(chat, message):
    registration = WebRegistration.objects.select_for_update().filter(telegram_chat=digest('chat', chat)).first()
    now = timezone.now()
    if (not registration or registration.stage not in LINK_STAGES or registration.request_deadline <= now
            or message['message_id'] <= registration.start_message_id):
        return None, 'restart', None
    if not accepts_contact(message['contact'], chat, registration.phone):
        return registration, 'mismatch', None
    if registration.issued_at and now - registration.issued_at < OTP_RESEND_COOLDOWN:
        return registration, 'wait', None
    try:
        reserve_attempt('registration-delivery-chat', str(chat), 10, timedelta(hours=1))
        reserve_attempt('registration-delivery-phone', registration.phone, 5, timedelta(hours=1))
    except Throttled:
        return registration, 'limited', None
    while True:
        code = f'{secrets.randbelow(1_000_000):06d}'
        code_digest = digest('code', f'{registration.pk}:{code}')
        if code_digest not in registration.issued_code_digests:
            break
    registration.stage = Stage.SENDING
    registration.issued_at = now
    registration.issued_code_digests.append(code_digest)
    registration.code_hash = make_password(code_digest)
    registration.expires_at = min(now + OTP_LIFETIME, registration.request_deadline)
    registration.save(update_fields=['stage', 'issued_at', 'code_hash', 'issued_code_digests', 'expires_at'])
    return registration, 'code', code


def process_update(api, bot_name, update):
    message = update.get('message', {})
    chat = private_sender(message)
    message_id = message.get('message_id')
    update_id = update.get('update_id')
    if chat is None or type(message_id) is not int or message_id <= 0 or type(update_id) is not int:
        return
    parts = message.get('text', '').split(maxsplit=1)
    is_start = bool(parts and parts[0].casefold() in {'/start', f'/start@{bot_name.casefold()}'})
    if not is_start and 'contact' not in message:
        return
    _, fresh = RegistrationBotUpdate.objects.get_or_create(key=digest('update', f'{bot_name.casefold()}:{update_id}'))
    if not fresh:
        return
    language = message['from'].get('language_code', 'ru')
    default = COPY.get(language, COPY['uz-Latn'] if language == 'uz' else COPY['ru'])
    if is_start:
        request_id = start_request_id(parts[1]) if len(parts) == 2 else None
        registration = bind_chat(request_id, digest('chat', chat), message_id) if request_id else None
        if registration is None:
            send(api, chat, default['restart'], reply_markup={'remove_keyboard': True})
            return
        prompt(api, chat, COPY[registration.locale])
        return
    registration, result, code = prepare_code(chat, message)
    labels = COPY[registration.locale] if registration else default
    if result == 'mismatch':
        prompt(api, chat, labels, result)
    elif code is None:
        send(api, chat, labels[result])
    else:
        delivered = send(api, chat, labels['code'].format(code=code), reply_markup={'remove_keyboard': True})
        update_fields = {'stage': Stage.CODE} if delivered else {
            'stage': Stage.DELIVERY_FAILED, 'code_hash': '', 'expires_at': registration.request_deadline,
        }
        WebRegistration.objects.filter(pk=registration.pk, stage=Stage.SENDING,
                                       issued_at=registration.issued_at).update(**update_fields)


def purge_registration_data():
    now = timezone.now()
    WebRegistration.objects.filter(expires_at__lte=now).exclude(
        stage__in=LINK_STAGES, request_deadline__gt=now,
    ).delete()
    RegistrationBotUpdate.objects.filter(received_at__lt=now - timedelta(hours=25)).delete()
