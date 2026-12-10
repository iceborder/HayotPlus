import hashlib
import hmac
import json
from urllib.parse import urlencode

from django.test import Client, TestCase, override_settings
from django.utils import timezone

from .models import AuditEvent, TelegramIdentity


TOKEN = "123456:synthetic-telegram-test-key"
ENDPOINT = "/api/v1/auth/telegram/session/"


def telegram_payload(telegram_id=123456789, *, age=0, query="query-a"):
    fields = {
        "auth_date": str(int(timezone.now().timestamp()) - age),
        "query_id": query,
        "user": json.dumps({"id": telegram_id, "first_name": "Synthetic", "username": "ignored_user"}),
    }
    check = "\n".join(f"{name}={value}" for name, value in sorted(fields.items()))
    secret = hmac.new(b"WebAppData", TOKEN.encode(), hashlib.sha256).digest()
    return urlencode({**fields, "hash": hmac.new(secret, check.encode(), hashlib.sha256).hexdigest()})


@override_settings(HAYOTPLUS_BOT_TOKEN=TOKEN)
class TelegramSessionTests(TestCase):
    def setUp(self):
        self.browser = Client(enforce_csrf_checks=True)
        self.browser.get("/")

    def post(self, data, *, browser=None, csrf=True, path=ENDPOINT):
        browser = browser or self.browser
        headers = {"HTTP_X_CSRFTOKEN": browser.cookies["csrftoken"].value} if csrf else {}
        return browser.post(path, data, content_type="application/json", **headers)

    def test_registration_logout_and_relogin_use_the_same_account(self):
        first_payload = telegram_payload()
        first = self.post({"init_data": first_payload})
        self.assertEqual(first.status_code, 200)
        self.assertTrue(first.json()["created"])
        user = TelegramIdentity.objects.select_related("user").get().user
        self.assertFalse(user.has_usable_password())
        self.assertEqual((user.first_name, user.email), ("", ""))
        self.assertIn("offline_account", self.browser.get("/").json())
        self.assertEqual(self.post({}, path="/api/v1/logout/").status_code, 204)
        self.assertNotIn("offline_account", self.browser.get("/").json())
        replay = self.post({"init_data": first_payload})
        self.assertEqual((replay.status_code, replay.json()["errors"]), (409, "telegram_reopen"))
        again = self.post({"init_data": telegram_payload(query="query-b")})
        self.assertEqual(again.json(), {"user_id": user.pk, "created": False})
        self.assertEqual(list(AuditEvent.objects.filter(owner_id=user.pk).order_by("id").values_list("action", flat=True)),
                         ["register", "login"])

    def test_rejects_missing_csrf_modified_expired_future_and_malformed_data(self):
        payload = telegram_payload()
        self.assertEqual(self.post({"init_data": payload}, csrf=False).status_code, 403)
        for invalid in (payload.replace("ignored_user", "changed_user"), telegram_payload(age=301),
                        telegram_payload(age=-31), payload + "&user=duplicate", telegram_payload(True)):
            with self.subTest(invalid=invalid[:20]):
                self.assertEqual(self.post({"init_data": invalid}).status_code, 403)
        self.assertFalse(TelegramIdentity.objects.exists())

    def test_active_session_cannot_be_replaced(self):
        self.assertEqual(self.post({"init_data": telegram_payload()}).status_code, 200)
        self.assertEqual(self.post({"init_data": telegram_payload(333333333)}).status_code, 409)
        self.assertEqual(TelegramIdentity.objects.count(), 1)

    @override_settings(HAYOTPLUS_BOT_TOKEN="")
    def test_missing_bot_token_returns_service_unavailable(self):
        self.assertEqual(self.post({"init_data": telegram_payload()}).status_code, 503)
