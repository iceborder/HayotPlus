import hashlib
import json
import re

from django.conf import settings
from django.core.cache import cache
from django.core.exceptions import RequestDataTooBig
from django.http import HttpResponse
from django.utils.crypto import constant_time_compare, salted_hmac
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

from hayotplus.project_env import registration_bot_token

from .registration_bot import BotApiError, TelegramBotApi, process_update, purge_registration_data
from .web_registration import registration_bot_username


WEBHOOK_PATH = '/api/v1/auth/web-registration/telegram-webhook/'
MAX_UPDATE_SIZE = 64 * 1024


def webhook_secret(token):
    return salted_hmac('hayotplus.telegram.registration.webhook', 'v1', secret=token, algorithm='sha256').hexdigest()


def webhook_url(host):
    return f'https://{host}{WEBHOOK_PATH}'


def webhook_bot():
    token = registration_bot_token()
    username = registration_bot_username()
    if not username or not re.fullmatch(r'[0-9]+:[A-Za-z0-9_-]+', token) or token == settings.HAYOTPLUS_BOT_TOKEN:
        return None
    return username, token


def webhook_online():
    bot = webhook_bot()
    if bot is None:
        return False
    _, token = bot
    host = settings.PRESENTATION_HOST
    cache_key = 'registration-webhook-online:' + hashlib.sha256(token.encode()).hexdigest()[:24]
    result = cache.get(cache_key)
    if result is None:
        try:
            state = TelegramBotApi(token).call('getWebhookInfo')
            result = isinstance(state, dict) and state.get('url') == webhook_url(host)
        except BotApiError:
            result = False
        cache.set(cache_key, result, timeout=30)
    return result


@csrf_exempt
@require_POST
def telegram_registration_webhook(request):
    bot = webhook_bot() if settings.HAYOTPLUS_REGISTRATION_WEBHOOK else None
    if bot is None:
        return HttpResponse(status=404)
    username, token = bot
    if not constant_time_compare(request.headers.get('X-Telegram-Bot-Api-Secret-Token', ''), webhook_secret(token)):
        return HttpResponse(status=403)
    if request.content_type != 'application/json':
        return HttpResponse(status=415)
    try:
        body = request.body
        if len(body) > MAX_UPDATE_SIZE:
            return HttpResponse(status=413)
        update = json.loads(body)
    except RequestDataTooBig:
        return HttpResponse(status=413)
    except (ValueError, RecursionError):
        return HttpResponse(status=400)
    if not isinstance(update, dict) or type(update.get('update_id')) is not int:
        return HttpResponse(status=400)
    message = update.get('message')
    if message is None:
        return HttpResponse(status=204)
    if (not isinstance(message, dict) or not isinstance(message.get('chat'), dict)
            or not isinstance(message.get('from'), dict) or not isinstance(message.get('text', ''), str)
            or ('contact' in message and not isinstance(message['contact'], dict))):
        return HttpResponse(status=400)
    if cache.add('registration-webhook-purge', True, timeout=300):
        purge_registration_data()
    process_update(TelegramBotApi(token), username, update)
    return HttpResponse(status=204)
