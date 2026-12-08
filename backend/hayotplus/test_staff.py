from datetime import timedelta
from unittest.mock import patch

import pyotp
from django.contrib.auth.models import Group, User
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APIClient, APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from access.models import StaffTotpState


@override_settings(ROOT_URLCONF="appointments.test_urls")
class StaffLoginTests(APITestCase):
    def setUp(self):
        self.username = "synthetic-catalog-staff"
        self.password = "Synthetic-password-for-tests-only"
        self.secret = pyotp.random_base32()
        self.user = User.objects.create_user(self.username, password=self.password)
        self.user.groups.add(Group.objects.create(name="catalog-admin"))
        config = override_settings(HAYOTPLUS_STAFF_TOTP={self.username: self.secret})
        config.enable()
        self.addCleanup(config.disable)

    def login(self, browser, *, code=None):
        browser.get("/")
        credentials = {"username": self.username, "password": self.password}
        if code is not None:
            credentials["totp"] = code
        return browser.post("/api/v1/login/", credentials, format="json",
                            HTTP_X_CSRFTOKEN=browser.cookies["csrftoken"].value)

    def test_password_only_and_old_bearer_cannot_access_staff_paths(self):
        path = "/api/v1/admin/catalog/"
        browser = APIClient(enforce_csrf_checks=True, REMOTE_ADDR="127.0.0.1")
        self.assertEqual(self.login(browser).status_code, 403)
        self.assertEqual(browser.get(path).status_code, 401)
        refresh = RefreshToken.for_user(self.user)
        token_client = APIClient(REMOTE_ADDR="127.0.0.1")
        token_client.credentials(HTTP_AUTHORIZATION=f"Bearer {refresh.access_token}")
        self.assertEqual(token_client.get(path).status_code, 403)
        response = token_client.post("/api/v1/auth/token/refresh/", {"refresh": str(refresh)}, format="json")
        self.assertEqual(response.status_code, 401)

    def test_two_factors_open_session_and_same_step_cannot_be_replayed(self):
        first = APIClient(enforce_csrf_checks=True, REMOTE_ADDR="127.0.0.1")
        second = APIClient(enforce_csrf_checks=True, REMOTE_ADDR="127.0.0.1")
        now = timezone.now()
        code = pyotp.TOTP(self.secret).at(now)
        with patch("access.staff_auth.timezone.now", return_value=now):
            self.assertEqual(self.login(first, code=code).status_code, 200)
            self.assertEqual(first.get("/api/v1/admin/catalog/").status_code, 200)
            self.assertEqual(self.login(second, code=code).status_code, 403)
        with override_settings(HAYOTPLUS_STAFF_TOTP={self.username: pyotp.random_base32()}):
            self.assertEqual(first.get("/api/v1/admin/catalog/").status_code, 403)
            self.assertEqual(first.post("/api/v1/logout/", {}, format="json",
                                        HTTP_X_CSRFTOKEN=first.cookies["csrftoken"].value).status_code, 204)

    def test_second_factor_is_throttled(self):
        now = timezone.now()
        code = pyotp.TOTP(self.secret).at(now)
        wrong = next(value for value in ("000000", "111111", "222222")
                     if value not in {code, pyotp.TOTP(self.secret).at(now - timedelta(seconds=30))})
        with patch("access.staff_auth.timezone.now", return_value=now):
            for _ in range(5):
                self.assertEqual(self.login(self.client, code=wrong).status_code, 403)
            self.assertGreater(StaffTotpState.objects.get(user=self.user).locked_until, now)
            self.assertEqual(self.login(self.client, code=code).status_code, 403)
