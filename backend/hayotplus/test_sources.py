from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.cache import cache
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from environment.models import DemoAirObservation

from .weather import WEATHER_CHECK_KEY, WEATHER_KEY


class SourceStatusTests(APITestCase):
    url = "/api/v1/admin/sources/"

    def setUp(self):
        cache.delete_many([WEATHER_KEY, WEATHER_CHECK_KEY])
        self.addCleanup(cache.delete_many, [WEATHER_KEY, WEATHER_CHECK_KEY])
        self.admin = get_user_model().objects.create_user("synthetic-source-admin")
        self.admin.groups.add(Group.objects.create(name="catalog-admin"))

    def test_only_catalog_admin_can_read_source_status(self):
        self.assertEqual(self.client.get(self.url).status_code, 401)
        user = get_user_model().objects.create_user("synthetic-source-patient")
        self.client.force_authenticate(user)
        self.assertEqual(self.client.get(self.url).status_code, 403)
        user.groups.add(Group.objects.create(name="clinic"))
        self.assertEqual(self.client.get(self.url).status_code, 403)
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.get(self.url).status_code, 200)

    @override_settings(AIR_WEB_FORECAST_ENABLED=True, AIR_WEB_MAP_ENABLED=False)
    @patch("hayotplus.weather.fetch_weather")
    def test_panel_reads_only_known_checks_and_fixture_metadata(self, fetch):
        now = timezone.now()
        DemoAirObservation.objects.create(
            district="tashkent-demo", source="synthetic-fixture", station="demo-station", quality="synthetic",
            unit="µg/m³", averaging_minutes=60, value="17.1", observed_at=now - timedelta(hours=2),
        )
        self.client.force_authenticate(self.admin)
        initial = self.client.get(self.url).json()
        self.assertEqual(initial["weather"]["state"], "not_checked")
        self.assertEqual(initial["demo_air"]["freshness"], "stale")
        self.assertIsNotNone(initial["demo_air"]["observed_at"])
        self.assertNotIn("value", initial["demo_air"])
        self.assertEqual(initial["air_web"], {"forecast_enabled": True, "stations_enabled": False})
        fetch.assert_not_awaited()

        fetch.return_value = {"kind": "model", "source": "Open-Meteo", "temperature_c": 11.4}
        self.assertEqual(self.client.get("/api/v1/demo/weather/").status_code, 200)
        weather = self.client.get(self.url).json()["weather"]
        self.assertEqual(weather["state"], "cached")
        self.assertEqual(weather["last_checked_at"], weather["last_success_at"])
        self.assertNotIn("temperature_c", weather)
        cache.delete(WEATHER_KEY)
        self.assertEqual(self.client.get(self.url).json()["weather"]["state"], "last_check_succeeded")

        fetch.side_effect = TimeoutError
        self.assertEqual(self.client.get("/api/v1/demo/weather/").status_code, 503)
        failed = self.client.get(self.url).json()["weather"]
        self.assertEqual(failed["state"], "last_check_failed")
        self.assertEqual(failed["last_success_at"], weather["last_success_at"])
        self.assertEqual(fetch.await_count, 2)
