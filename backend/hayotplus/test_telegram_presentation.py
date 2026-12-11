from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory

from django.test import Client, TestCase, override_settings

from access.test_telegram_auth import ENDPOINT, TOKEN, telegram_payload


@override_settings(ROOT_URLCONF="hayotplus.telegram_presentation_urls", HAYOTPLUS_BOT_TOKEN=TOKEN)
class TelegramPresentationTests(TestCase):
    def test_public_profile_exposes_session_and_keeps_patient_apis_closed(self):
        browser = Client(enforce_csrf_checks=True)
        self.assertEqual(browser.get("/session-bootstrap").json(), {"authenticated": False})
        response = browser.post(
            ENDPOINT, {"init_data": telegram_payload()}, content_type="application/json",
            HTTP_X_CSRFTOKEN=browser.cookies["csrftoken"].value,
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(browser.get("/session-bootstrap").json(), {"authenticated": True})
        for path in ("/api/v1/auth/otp/request/", "/api/v1/demo/session/", "/api/v1/profile/"):
            self.assertEqual(browser.get(path).status_code, 404)

    def test_web_routes_and_versioned_assets(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "assets").mkdir()
            (root / "index.html").write_text("<main>HayotPlus</main>", encoding="utf-8")
            (root / "assets" / "index-example.js").write_text("void 0", encoding="utf-8")
            (root / "assets" / "nature-example.mp4").write_bytes(b"1234567890")
            for name in ("login", "register", "sos", "geomagnetic", "today", "alerts", "accessibility"):
                (root / name).mkdir()
                (root / name / "index.html").write_text(name, encoding="utf-8")
            with self.settings(TELEGRAM_PRESENTATION_DIST=root, MIDDLEWARE=[]):
                for route in ("/", "/login", "/register", "/sos", "/geomagnetic"):
                    with closing(self.client.get(route)) as response:
                        self.assertEqual(response.status_code, 200)
                        self.assertIn("no-cache", response["Cache-Control"])
                        self.assertIn("https://telegram.org", response["Content-Security-Policy"])
                        self.assertIn("https://services.swpc.noaa.gov", response["Content-Security-Policy"])
                for method in (self.client.get, self.client.head):
                    with closing(method("/qa-missing")) as missing:
                        self.assertEqual(missing.status_code, 404)
                        self.assertEqual(missing["Content-Type"], "text/html")
                with closing(self.client.get("/account?tab=alerts")) as alias:
                    self.assertEqual(b"".join(alias.streaming_content), b"alerts")
                with closing(self.client.get("/assets/index-example.js")) as response:
                    self.assertEqual(response.status_code, 200)
                    self.assertIn("immutable", response["Cache-Control"])
                self.assertEqual(self.client.get("/assets/missing.js").status_code, 404)
                video = "/assets/nature-example.mp4"
                response = self.client.get(video, HTTP_RANGE="bytes=2-5")
                self.assertEqual((response.status_code, response["Content-Range"], response.content),
                                 (206, "bytes 2-5/10", b"3456"))
                self.assertEqual(self.client.get(video, HTTP_RANGE="bytes=10-").status_code, 416)
