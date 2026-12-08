from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import Client, TestCase

from .weather import WEATHER_KEY
from .weather_mcp import mcp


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
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response["Content-Type"], "application/problem+json")

    def test_session_bootstrap_is_uncached_and_loopback_only(self):
        response = self.browser.get("/")
        self.assertEqual(response.json(), {"synthetic": True, "cabinet_session": ""})
        self.assertIn("no-store", response["Cache-Control"])
        self.assertEqual(self.browser.get("/", REMOTE_ADDR="192.0.2.2").status_code, 403)

    def test_demo_registration_creates_session(self):
        endpoint = "/api/v1/demo/register/"
        self.assertEqual(self.browser.post(endpoint, {}, content_type="application/json").status_code, 403)
        self.browser.get("/")
        headers = {"HTTP_X_CSRFTOKEN": self.browser.cookies["csrftoken"].value}
        response = self.browser.post(endpoint, {"name": "998900000000"}, content_type="application/json", **headers)
        self.assertEqual(response.status_code, 400)
        self.assertEqual(get_user_model().objects.count(), 0)
        response = self.browser.post(endpoint, {"name": "  Самир  "}, content_type="application/json", **headers)
        self.assertEqual(response.status_code, 201)
        user = get_user_model().objects.get(pk=response.json()["user_id"])
        self.assertEqual(user.first_name, "Самир")
        self.assertFalse(user.has_usable_password())
        headers["HTTP_X_CSRFTOKEN"] = self.browser.cookies["csrftoken"].value
        response = self.browser.post(endpoint, {"name": "Другое имя"}, content_type="application/json", **headers)
        self.assertEqual(response.status_code, 409)
        self.assertEqual(get_user_model().objects.count(), 1)


class WeatherPreviewTests(TestCase):
    def setUp(self):
        cache.delete(WEATHER_KEY)
        self.addCleanup(cache.delete, WEATHER_KEY)

    @patch("hayotplus.weather.fetch_weather")
    def test_public_city_weather_is_cached(self, fetch):
        fetch.return_value = {"kind": "model", "source": "Open-Meteo", "temperature_c": 11.4}
        for _ in range(2):
            response = self.client.get("/api/v1/demo/weather/")
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json(), fetch.return_value)
        fetch.assert_awaited_once_with()

    @patch("hayotplus.weather.fetch_weather", side_effect=TimeoutError)
    def test_unavailable_weather_has_no_placeholder_values(self, fetch):
        response = self.client.get("/api/v1/demo/weather/")
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response["Content-Type"], "application/problem+json")
        self.assertNotIn("temperature_c", response.json())
        fetch.assert_awaited_once_with()

    @patch("hayotplus.weather_mcp._read_forecast")
    async def test_mcp_returns_structured_model_data_in_utc(self, read_forecast):
        read_forecast.return_value = {
            "timezone": "Asia/Tashkent",
            "utc_offset_seconds": 18000,
            "current": {
                "time": "2026-11-22T14:00",
                "temperature_2m": 19.8,
                "apparent_temperature": 18.8,
                "wind_speed_10m": 4.8,
            },
            "daily": {
                "time": [f"2026-11-{day}" for day in range(22, 29)],
                "temperature_2m_min": [7.0] * 7,
                "temperature_2m_max": [20.0] * 7,
            },
        }
        _, structured = await mcp.call_tool("tashkent_weather", {})
        self.assertEqual(structured["kind"], "model")
        self.assertEqual(structured["valid_at"], "2026-11-22T09:00:00+00:00")
        self.assertEqual(len(structured["forecast"]), 7)
