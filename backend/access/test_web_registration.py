import re
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Barrier
from unittest import skipUnless
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.cache import cache
from django.db import close_old_connections, connection, connections
from django.test import Client, SimpleTestCase, TestCase, override_settings
from django.utils import timezone

from .models import AuditEvent, PhoneIdentity, RegistrationBotHeartbeat, WebRegistration
from .registration_bot import BotApiError, process_update, purge_registration_data
from .registration_webhook import WEBHOOK_PATH, webhook_secret
from .sms import FakeSmsAdapter
from .web_registration import Stage, begin_registration


BASE = '/api/v1/auth/web-registration/'
LOGIN = '/api/v1/auth/phone/session/'
BOT = 'SyntheticRegistrationTestBot'
PHONE = '998909012345'
PASSWORD = 'Willow-river-at-dawn-87'
CHAT = 870012345
WEBHOOK_TOKEN = '123456:synthetic_registration_test_token'


class FakeBotApi:
    def __init__(self):
        self.messages = []
        self.fail = False

    def call(self, method, **message):
        if self.fail:
            raise BotApiError()
        self.messages.append(message)

    @property
    def codes(self):
        return [code for message in self.messages for code in re.findall(r'(?<![0-9])[0-9]{6}(?![0-9])', message['text'])]


def telegram_update(update_id, *, chat=CHAT, **message):
    return {'update_id': update_id, 'message': {
        'message_id': update_id, 'chat': {'id': chat, 'type': 'private'},
        'from': {'id': chat, 'is_bot': False, 'language_code': 'en'}, **message,
    }}


def token_from_state(state):
    return parse_qs(urlsplit(state['telegram_url']).query)['start'][0]


def post(browser, url, data):
    return browser.post(url, data, content_type='application/json',
                        HTTP_X_CSRFTOKEN=browser.cookies['csrftoken'].value)


def browser_client(bootstrap='/'):
    browser = Client(enforce_csrf_checks=True)
    browser.get(bootstrap)
    return browser


def synthetic_contact(bot, state, counter=10, chat=CHAT):
    process_update(bot, BOT, telegram_update(counter, chat=chat, text='/start ' + token_from_state(state)))
    process_update(bot, BOT, telegram_update(counter + 1, chat=chat, contact={'phone_number': '+' + PHONE, 'user_id': chat}))
    return bot.codes[-1]


@override_settings(ROOT_URLCONF='hayotplus.telegram_presentation_urls',
                   HAYOTPLUS_REGISTRATION_BOT_USERNAME=BOT, HAYOTPLUS_REGISTRATION_WEBHOOK=True,
                   PRESENTATION_HOST='registration.example.test')
class RegistrationWebhookTests(TestCase):
    def test_webhook_delivers_one_code_and_keeps_browser_flow(self):
        browser = browser_client('/session-bootstrap')
        bot = FakeBotApi()

        def bot_api(method, **params):
            if method == 'getWebhookInfo':
                return {'url': 'https://registration.example.test' + WEBHOOK_PATH}
            return bot.call(method, **params)

        cache.clear()
        self.addCleanup(cache.clear)
        with patch('access.registration_webhook.registration_bot_token', return_value=WEBHOOK_TOKEN), \
             patch('access.registration_webhook.TelegramBotApi') as api:
            api.return_value.call.side_effect = bot_api
            state = post(browser, BASE, {'phone': PHONE, 'locale': 'en'}).json()
            self.assertTrue(state['bot_online'])
            start = telegram_update(10, text='/start ' + token_from_state(state))
            contact = telegram_update(11, contact={'phone_number': '+' + PHONE, 'user_id': CHAT})
            webhook_client = Client(enforce_csrf_checks=True)
            self.assertEqual(webhook_client.post(WEBHOOK_PATH, start, content_type='application/json').status_code, 403)
            header = {'HTTP_X_TELEGRAM_BOT_API_SECRET_TOKEN': webhook_secret(WEBHOOK_TOKEN)}
            for update in (start, contact, contact):
                response = webhook_client.post(WEBHOOK_PATH, update, content_type='application/json', **header)
                self.assertEqual(response.status_code, 204)
            self.assertEqual(len(bot.codes), 1)
            self.assertEqual(post(browser, BASE + 'verify/', {'request_id': state['request_id'],
                                                              'code': bot.codes[0]}).status_code, 200)
            self.assertEqual(post(browser, BASE + 'complete/', {'request_id': state['request_id'],
                                                                'password': PASSWORD}).status_code, 201)
            self.assertTrue(browser.get('/session-bootstrap').json()['authenticated'])


@override_settings(HAYOTPLUS_REGISTRATION_BOT_USERNAME=BOT)
class WebRegistrationTests(TestCase):
    def setUp(self):
        self.browser = browser_client()
        self.bot = FakeBotApi()

    def start(self, browser=None):
        browser = browser or self.browser
        response = post(browser, BASE, {'phone': '+998 (90) 901-23-45', 'locale': 'en'})
        self.assertEqual(response.status_code, 201, response.content)
        return response.json()

    def verify(self, state, code, browser=None):
        return post(browser or self.browser, BASE + 'verify/', {'request_id': state['request_id'], 'code': code})

    def complete(self, state, password=PASSWORD, browser=None):
        return post(browser or self.browser, BASE + 'complete/', {'request_id': state['request_id'], 'password': password})

    def test_complete_flow_reloads_logs_out_and_signs_in_with_password(self):
        self.assertFalse(self.browser.get(BASE).json()['bot_online'])
        RegistrationBotHeartbeat.objects.create(username=BOT.casefold(), polled_at=timezone.now())
        start = self.start()
        self.assertTrue(start['bot_online'])
        self.assertEqual(start, self.browser.get(BASE).json())
        self.assertNotIn(PHONE, start['telegram_url'])
        self.assertRegex(token_from_state(start), '^[a-f0-9]{64}$')
        self.assertFalse(get_user_model().objects.exists())
        self.assertEqual(self.complete(start).status_code, 409)
        code = synthetic_contact(self.bot, start)
        self.assertTrue(self.bot.messages[0]['reply_markup']['keyboard'][0][0]['request_contact'])
        self.assertNotIn(code, self.browser.get(BASE).content.decode())
        self.assertEqual(self.browser.get(BASE).json()['stage'], 'code')
        self.assertEqual(self.verify(start, code).status_code, 200)
        self.assertEqual(self.browser.get(BASE).json()['stage'], 'password')
        self.assertEqual(self.verify(start, code).status_code, 409)
        self.assertEqual(self.complete(start, '123456789012').status_code, 400)
        before = {key: self.browser.cookies[key].value for key in ('csrftoken', 'sessionid')}
        created = self.complete(start)
        self.assertEqual(created.status_code, 201)
        user_id = created.json()['user_id']
        for key, old in before.items():
            self.assertNotEqual(old, self.browser.cookies[key].value)
        self.assertEqual(int(self.browser.session['_auth_user_id']), user_id)
        self.assertTrue(self.browser.get('/').json()['offline_account'])
        account = PhoneIdentity.objects.get(phone=PHONE)
        self.assertEqual(account.user_id, user_id)
        self.assertTrue(account.user.check_password(PASSWORD))
        self.assertFalse(account.user.is_staff or account.user.groups.exists())
        self.assertEqual(self.complete(start, 'A different long password').status_code, 409)
        self.assertEqual(post(self.browser, '/api/v1/logout/', {}).status_code, 204)
        clean = browser_client()
        FakeSmsAdapter.outbox.clear()
        self.addCleanup(FakeSmsAdapter.outbox.clear)
        otp = post(clean, '/api/v1/auth/otp/request/', {'phone': PHONE})
        self.assertEqual(otp.status_code, 202)
        legacy_login = post(clean, '/api/v1/auth/otp/session/', {'phone': PHONE,
                            'challenge_id': otp.json()['challenge_id'], 'code': FakeSmsAdapter.outbox[-1].code})
        self.assertEqual(legacy_login.status_code, 400)
        self.assertNotIn('_auth_user_id', clean.session)
        wrong = post(clean, LOGIN, {'phone': PHONE, 'password': 'wrong password'})
        unknown = post(clean, LOGIN, {'phone': '998999012345', 'password': 'wrong password'})
        self.assertEqual((wrong.status_code, wrong.json()), (unknown.status_code, unknown.json()))
        with self.settings(HAYOTPLUS_REGISTRATION_BOT_USERNAME=''):
            self.assertEqual(post(clean, LOGIN, {'phone': '90 901 23 45', 'password': PASSWORD}).json(), {'user_id': user_id})
        self.assertEqual(list(AuditEvent.objects.order_by('id').values_list('action', 'object_type')),
                         [('register', 'web_session'), ('login', 'web_session')])

    def test_csrf_browser_binding_cancel_and_stale_tab(self):
        response = self.browser.post(BASE, {'phone': PHONE, 'locale': 'ru'}, content_type='application/json')
        self.assertEqual(response.status_code, 403)
        first = self.start()
        code = synthetic_contact(self.bot, first)
        other = browser_client()
        self.assertEqual(other.get(BASE).json()['stage'], 'phone')
        self.assertEqual(self.verify(first, code, other).status_code, 409)
        self.assertEqual(self.complete(first, browser=other).status_code, 409)
        self.assertEqual(post(self.browser, BASE + 'cancel/', {'request_id': first['request_id']}).status_code, 200)
        self.assertEqual(self.browser.get(BASE).json()['stage'], 'phone')
        second = self.start()
        self.assertEqual(self.verify(first, code).status_code, 409)
        self.assertEqual(post(self.browser, BASE + 'cancel/', {'request_id': first['request_id']}).status_code, 409)
        self.assertEqual(self.browser.get(BASE).json(), second)

    def test_groups_invalid_contacts_and_repeated_telegram_events(self):
        first = self.start()
        token = token_from_state(first)
        group = telegram_update(1, text=f'/start {token}')
        group['message']['chat'] = {'id': -1, 'type': 'group'}
        process_update(self.bot, BOT, group)
        self.assertEqual(self.bot.messages, [])
        process_update(self.bot, BOT, telegram_update(2, text=f'/start {token}'))
        process_update(self.bot, BOT, telegram_update(2, text=f'/start {token}'))
        self.assertEqual(len(self.bot.messages), 1)
        for update_id, contact, extra in (
            (3, {'phone_number': PHONE, 'user_id': CHAT + 1}, {}),
            (4, {'phone_number': PHONE}, {}),
            (5, {'phone_number': '998999012345', 'user_id': CHAT}, {}),
            (6, {'phone_number': PHONE, 'user_id': CHAT}, {'forward_origin': {'type': 'user'}}),
        ):
            process_update(self.bot, BOT, telegram_update(update_id, contact=contact, **extra))
        self.assertFalse(self.bot.codes)
        self.assertEqual(WebRegistration.objects.get().attempts, 0)
        exact = telegram_update(7, contact={'phone_number': PHONE, 'user_id': CHAT})
        process_update(self.bot, BOT, exact)
        process_update(self.bot, BOT, exact)
        self.assertEqual(len(self.bot.codes), 1)

    def test_expiry_resend_delivery_failure_and_attempt_lockout(self):
        state = self.start()
        token = token_from_state(state)
        process_update(self.bot, BOT, telegram_update(1, text=f'/start {token}'))
        self.bot.fail = True
        contact = {'phone_number': PHONE, 'user_id': CHAT}
        process_update(self.bot, BOT, telegram_update(2, contact=contact))
        self.assertEqual(self.browser.get(BASE).json()['stage'], 'delivery_failed')
        self.assertFalse(WebRegistration.objects.get().code_hash)
        self.bot.fail = False
        WebRegistration.objects.update(issued_at=timezone.now() - timedelta(minutes=2))
        old_code = synthetic_contact(self.bot, state, 10)
        WebRegistration.objects.update(issued_at=timezone.now() - timedelta(minutes=6),
                                       expires_at=timezone.now() - timedelta(seconds=1))
        self.assertEqual(self.browser.get(BASE).json()['stage'], 'code_expired')
        self.assertEqual(self.verify(state, old_code).status_code, 409)
        new_code = synthetic_contact(self.bot, state, 20)
        self.assertNotEqual(old_code, new_code)
        for _ in range(4):
            self.assertEqual(self.verify(state, old_code).status_code, 400)
        self.assertEqual(self.verify(state, old_code).status_code, 429)
        self.assertEqual(self.verify(state, new_code).status_code, 429)
        self.assertEqual(self.complete(state).status_code, 409)
        WebRegistration.objects.update(expires_at=timezone.now() - timedelta(minutes=1))
        purge_registration_data()
        self.assertFalse(WebRegistration.objects.exists())

    def test_legacy_identity_is_neither_overwritten_nor_enabled(self):
        user = get_user_model().objects.create_user(username='legacy', password=PASSWORD, is_active=False)
        identity = PhoneIdentity.objects.create(user=user, phone=PHONE)
        state = self.start()
        self.assertEqual(self.verify(state, synthetic_contact(self.bot, state)).status_code, 200)
        self.assertEqual(self.complete(state).json()['errors'], 'registration_conflict')
        identity.refresh_from_db()
        user.refresh_from_db()
        self.assertEqual(get_user_model().objects.count(), 1)
        self.assertFalse(user.is_active or identity.web_password_enabled)
        self.assertIsNone(identity.verified_at)
        self.assertTrue(user.check_password(PASSWORD))
        self.assertEqual(post(self.browser, LOGIN, {'phone': PHONE, 'password': PASSWORD}).status_code, 403)

    def test_phone_login_refuses_staff_and_presentation_keeps_clinical_routes_closed(self):
        with self.settings(ROOT_URLCONF='hayotplus.telegram_presentation_urls'):
            browser = browser_client('/session-bootstrap')
            state = self.start(browser)
            self.assertEqual(self.verify(state, synthetic_contact(self.bot, state), browser).status_code, 200)
            self.assertEqual(self.complete(state, browser=browser).status_code, 201)
            self.assertTrue(browser.get('/session-bootstrap').json()['authenticated'])
            self.assertEqual(browser.get('/api/v1/profile/').status_code, 404)
            self.assertEqual(post(browser, '/api/v1/logout/', {}).status_code, 204)
            user = PhoneIdentity.objects.get().user
            user.groups.add(Group.objects.create(name='doctor'))
            self.assertEqual(post(browser_client('/session-bootstrap'), LOGIN,
                                  {'phone': PHONE, 'password': PASSWORD}).status_code, 403)

    def test_server_limits_start_and_login_and_handles_unconfigured_bot(self):
        self.assertEqual(post(self.browser, BASE, {'phone': '123', 'locale': 'en'}).status_code, 400)
        for _ in range(5):
            self.start()
        response = post(self.browser, BASE, {'phone': PHONE, 'locale': 'en'})
        self.assertEqual(response.status_code, 429)
        for _ in range(10):
            response = post(self.browser, LOGIN, {'phone': PHONE, 'password': PASSWORD})
            self.assertEqual(response.status_code, 403)
        self.assertEqual(post(self.browser, LOGIN, {'phone': PHONE, 'password': PASSWORD}).status_code, 429)
        with self.settings(HAYOTPLUS_REGISTRATION_BOT_USERNAME=''):
            self.assertEqual(self.browser.get(BASE).status_code, 503)


@skipUnless(connection.vendor == 'postgresql', 'Requires PostgreSQL row locking')
@override_settings(HAYOTPLUS_REGISTRATION_BOT_USERNAME=BOT)
class ConcurrentWebRegistrationTests(SimpleTestCase):
    # Concurrent clients need committed rows. The runner drops the database;
    # TransactionTestCase's TRUNCATE would violate the append-only audit trigger.
    databases = {'default'}

    def test_competing_verified_browsers_create_one_account(self):
        browsers = [browser_client(), browser_client()]
        requests = [begin_registration(browser.session.session_key, PHONE, 'en') for browser in browsers]
        WebRegistration.objects.filter(pk__in=[row.pk for row in requests]).update(stage=Stage.PASSWORD)
        accounts_before = get_user_model().objects.count()
        barrier = Barrier(2, timeout=10)

        def finish(index):
            close_old_connections()
            try:
                barrier.wait()
                return post(browsers[index], BASE + 'complete/', {
                    'request_id': str(requests[index].pk), 'password': PASSWORD + str(index),
                }).status_code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as executor:
            results = list(executor.map(finish, range(2)))
        self.assertCountEqual(results, [201, 409])
        self.assertEqual(get_user_model().objects.count(), accounts_before + 1)
        identity = PhoneIdentity.objects.get(phone=PHONE)
        self.assertTrue(identity.user.check_password(PASSWORD + str(results.index(201))))
