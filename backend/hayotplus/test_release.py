from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.checks import run_checks
from django.db import close_old_connections, connection
from django.test import SimpleTestCase, TestCase
from django.utils import timezone
from rest_framework.exceptions import Throttled
from rest_framework.test import APIClient

from access.models import AuthAttemptWindow
from access.throttling import ACCOUNT_LIMIT, ADDRESS_LIMIT, WINDOW, reserve_attempt


class PasswordThrottleTests(TestCase):
    def setUp(self):
        self.client = APIClient(enforce_csrf_checks=True)
        self.client.get("/")
        self.headers = {"HTTP_X_CSRFTOKEN": self.client.cookies["csrftoken"].value}

    def post(self, username, password="wrong"):
        return self.client.post("/api/v1/login/", {"username": username, "password": password},
                                format="json", **self.headers)

    def test_unknown_and_existing_accounts_are_limited_before_password_verification(self):
        user = get_user_model().objects.create_user("synthetic-staff", password="synthetic-password")
        for name in (user.username, "nonexistent"):
            with patch("hayotplus.views.authenticate", return_value=None) as authenticate:
                for _ in range(ACCOUNT_LIMIT):
                    self.assertEqual(self.post(name).status_code, 403)
                denied = self.post(name)
                self.assertEqual(denied.status_code, 429)
                self.assertEqual(denied["Content-Type"], "application/problem+json")
                self.assertGreater(int(denied["Retry-After"]), 0)
                self.assertEqual(authenticate.call_count, ACCOUNT_LIMIT)
                self.assertNotIn(name, denied.content.decode())
        self.assertTrue(all(len(key) == 64 for key in AuthAttemptWindow.objects.values_list("key", flat=True)))
        AuthAttemptWindow.objects.update(started_at=timezone.now() - WINDOW - timedelta(seconds=1))
        self.assertEqual(self.post(user.username, "synthetic-password").status_code, 200)

    def test_changing_username_or_forwarded_address_does_not_bypass_address_limit(self):
        with patch("hayotplus.views.authenticate", return_value=None) as authenticate:
            for index in range(ADDRESS_LIMIT):
                self.headers["HTTP_X_FORWARDED_FOR"] = f"192.0.2.{index + 1}"
                self.assertEqual(self.post(f"synthetic-{index}").status_code, 403)
            self.assertEqual(self.post("another-account").status_code, 429)
            self.assertEqual(authenticate.call_count, ADDRESS_LIMIT)


class ReleaseBoundaryTests(SimpleTestCase):
    def test_deployment_check_reports_local_profile_and_fake_sms(self):
        ordinary = run_checks()
        self.assertFalse(any(error.id.startswith("hayotplus.") for error in ordinary))
        deployed = run_checks(include_deployment_checks=True)
        ids = {error.id for error in deployed}
        self.assertTrue({"hayotplus.E001", "hayotplus.E002"} <= ids)


class AuthAttemptConcurrencyTests(SimpleTestCase):
    # Committed fixtures are required by concurrent connections. The isolated
    # test DB is dropped by the runner; an audit table must never be flushed.
    databases = {"default"}
    def test_parallel_password_attempts_cannot_exceed_limit(self):
        if connection.vendor != "postgresql":
            self.skipTest("Row lock concurrency requires PostgreSQL")
        reserve_attempt("test", "synthetic", 2)

        def attempt(_):
            close_old_connections()
            try:
                reserve_attempt("test", "synthetic", 2)
                return "allowed"
            except Throttled:
                return "limited"
            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=6) as pool:
            results = list(pool.map(attempt, range(6)))
        self.assertEqual(results.count("allowed"), 1)
        self.assertEqual(results.count("limited"), 5)
        self.assertEqual(AuthAttemptWindow.objects.get().attempts, 2)
