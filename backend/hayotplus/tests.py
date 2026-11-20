from django.contrib.auth import get_user_model
from django.test import Client, TestCase

from .labels import LABELS


class DemoSessionTests(TestCase):
    def setUp(self):
        self.browser = Client(enforce_csrf_checks=True)

    def test_bootstrap_session_requires_csrf_and_is_isolated(self):
        endpoint = "/api/v1/demo/session/"
        self.assertEqual(self.browser.post(endpoint, {}, content_type="application/json").status_code, 403)
        self.browser.get("/")
        def start(client):
            return client.post(endpoint, {}, content_type="application/json",
                               HTTP_X_CSRFTOKEN=client.cookies["csrftoken"].value)
        first = start(self.browser).json()["user_id"]
        self.assertEqual(start(self.browser).json()["user_id"], first)
        second = Client(enforce_csrf_checks=True)
        second.get("/")
        self.assertNotEqual(start(second).json()["user_id"], first)
        self.assertFalse(get_user_model().objects.get(pk=first).has_usable_password())
        self.assertEqual(self.browser.get("/api/v1/profile/").json()["id"], first)

    def test_login_logout_require_csrf_and_invalidate_access(self):
        self.browser.get("/")
        user = get_user_model().objects.create_user("fixture", password="only-for-unit-test")
        creds = {"username": user.username, "password": "only-for-unit-test"}
        endpoint = "/api/v1/login/"
        self.assertEqual(self.browser.post(endpoint, creds, content_type="application/json").status_code, 403)
        def post(path, payload):
            return self.browser.post(path, payload, content_type="application/json",
                                     HTTP_X_CSRFTOKEN=self.browser.cookies["csrftoken"].value)
        self.assertEqual(post(endpoint, creds).json()["user_id"], user.pk)
        self.assertEqual(self.browser.post("/api/v1/logout/", {}, content_type="application/json").status_code, 403)
        self.assertEqual(post("/api/v1/logout/", {}).status_code, 204)
        response = self.browser.get("/api/v1/profile/")
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response["Content-Type"], "application/problem+json")

    def test_demo_locales_and_loopback_boundary(self):
        for locale, labels in LABELS.items():
            response = self.browser.get("/", {"lang": locale})
            self.assertContains(response, labels["start"])
            self.assertContains(response, f'lang="{locale}"')
            self.assertIn("no-store", response["Cache-Control"])
        self.assertEqual(self.browser.get("/", REMOTE_ADDR="192.0.2.2").status_code, 403)
