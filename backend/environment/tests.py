from datetime import datetime, timedelta, timezone
from io import StringIO
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.urls import reverse
from rest_framework.test import APITestCase

from .models import DemoAirObservation


class EnvironmentTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.reader = get_user_model().objects.create_user(username="demo-air-reader")
        call_command("seed_demo_air", stdout=StringIO())
        cls.last = DemoAirObservation.objects.latest("observed_at")

    def setUp(self):
        self.client.force_authenticate(self.reader)

    def get_at(self, route, at, **query):
        with patch("environment.views.timezone.now", return_value=at):
            return self.client.get(reverse(route), query)

    def test_seed_is_repeatable_and_preserves_timestamps(self):
        before = list(DemoAirObservation.objects.order_by("id").values())
        call_command("seed_demo_air", stdout=StringIO())
        self.assertEqual(list(DemoAirObservation.objects.order_by("id").values()), before)
        self.assertEqual(len(before), 2)

    def test_freshness_boundary_uses_observation_time(self):
        boundary = self.last.observed_at + timedelta(minutes=90)
        response = self.get_at("air-current", boundary - timedelta(microseconds=1))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["freshness"], "fresh")
        response = self.get_at("air-current", boundary)
        self.assertEqual(response.data["freshness"], "stale")
        self.assertTrue(response.data["synthetic"])
        self.assertEqual(response.data["observation"], {
            "id": self.last.pk,
            "kind": "observation",
            "pollutant": "PM2.5",
            "value": "18.5",
            "unit": "µg/m³",
            "averaging_minutes": 60,
            "observed_at": "2025-11-17T05:00:00Z",
            "source": "synthetic-fixture",
            "station": "demo-station",
            "quality": "synthetic",
        })
        self.assertIsNone(response.data["aqi"])
        self.assertIsNone(response.data["forecast"])
        self.assertIn("no-store", response["Cache-Control"])

    def test_future_records_and_empty_database_have_no_reading(self):
        before = datetime(2025, 1, 1, tzinfo=timezone.utc)
        response = self.get_at("air-current", before)
        self.assertEqual(response.data["freshness"], "unavailable")
        self.assertIsNone(response.data["observation"])
        DemoAirObservation.objects.all().delete()
        response = self.client.get(reverse("advice-digest"))
        self.assertEqual(response.data["text"], "Демо. Данных о воздухе пока нет.")

    def test_localized_template_identifies_stale_time_and_value(self):
        at = self.last.observed_at + timedelta(minutes=91)
        for locale, marker in (("ru", "устарели"), ("uz-Cyrl", "эскирган"), ("uz-Latn", "eskirgan")):
            with self.subTest(locale=locale):
                response = self.get_at("advice-digest", at, locale=locale)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response["Content-Language"], locale)
                self.assertEqual(response.data["method"], "template")
                self.assertEqual(response.data["locale"], locale)
                self.assertIn("17.11.2025 10:00", response.data["text"])
                self.assertIn("18.5 µg/m³", response.data["text"])
                self.assertIn(marker, response.data["text"])
                self.assertLess(len(response.data["text"]), 600)

    def test_unsupported_location_or_locale_does_not_fall_back_to_demo(self):
        for route, query in (("air-current", {"district": "unknown"}),
                             ("air-current", {"lat": "41"}),
                             ("advice-digest", {"locale": "xx"}),
                             ("advice-digest", {"locale": ["ru", "uz-Latn"]})):
            with self.subTest(route=route, query=query):
                self.assertEqual(self.client.get(reverse(route), query).status_code, 400)

    def test_auth_required(self):
        self.client.force_authenticate(None)
        for route in ("air-current", "advice-digest"):
            response = self.client.get(reverse(route))
            self.assertIn(response.status_code, (401, 403))
