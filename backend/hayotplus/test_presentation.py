from unittest.mock import patch

from django.db import OperationalError, connection
from django.test import TestCase, override_settings


@override_settings(ROOT_URLCONF="hayotplus.presentation_urls")
class PresentationTests(TestCase):
    def test_public_routes_return_only_the_presentation_status(self):
        for path in ("/", "/healthz", "/api/v1/presentation/"):
            response = self.client.get(path)
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json(), {"service": "HayotPlus", "mode": "presentation",
                                               "synthetic": True, "database": "PostgreSQL", "status": "ready"})
            self.assertIn("no-store", response["Cache-Control"])
            self.assertEqual(self.client.post(path).status_code, 405)
        for path in ("/api/v1/demo/session/", "/api/v1/auth/otp/request/", "/api/v1/profile/", "/docs/"):
            self.assertEqual(self.client.get(path).status_code, 404)

    def test_database_failure_returns_a_generic_health_status(self):
        with patch.object(connection, "cursor", side_effect=OperationalError("internal detail")):
            response = self.client.get("/healthz")
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json(), {"status": "unavailable", "synthetic": True})
