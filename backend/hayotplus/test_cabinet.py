from urllib.parse import urlencode
from uuid import uuid4

from django.contrib.auth import get_user_model
from django.test import Client, TestCase
from django.utils import timezone

from access.models import AuditEvent
from health.models import Measurement
from journal.models import Symptom


class CabinetSessionTests(TestCase):
    header = "HTTP_X_HAYOTPLUS_CABINET_SESSION"

    def setUp(self):
        users = get_user_model().objects
        self.patient = users.create_user(username="synthetic-cabinet-first")
        self.other = users.create_user(username="synthetic-cabinet-second")
        self.browser = Client(enforce_csrf_checks=True, REMOTE_ADDR="127.0.0.1")
        self.old_stamp = self.open_as(self.patient)

    def open_as(self, user):
        self.browser.force_login(user)
        return self.browser.get("/").json()["cabinet_session"]

    def symptom(self, stamp, payload):
        return self.browser.post("/api/v1/health/symptoms/", payload, content_type="application/json",
                                 HTTP_X_CSRFTOKEN=self.browser.cookies["csrftoken"].value,
                                 **{self.header: stamp})

    def test_stale_tab_cannot_replay_into_another_patient_or_read_their_timeline(self):
        payload = {"client_id": str(uuid4()), "kind": "cough", "severity": 2,
                   "occurred_at": timezone.now().isoformat(), "note": "Synthetic draft"}
        self.assertEqual(self.symptom(self.old_stamp, payload).status_code, 201)
        fresh = self.open_as(self.other)
        denied = self.symptom(self.old_stamp, payload)
        self.assertEqual(denied.status_code, 403)
        self.assertEqual(denied.json()["errors"], "cabinet_session_changed")
        self.assertIn("no-store", denied["Cache-Control"])
        self.assertFalse(Symptom.objects.filter(owner=self.other).exists())
        timeline = "/api/v1/health/timeline/"
        self.assertEqual(self.browser.get(timeline, **{self.header: self.old_stamp}).status_code, 403)
        self.assertEqual(self.browser.get(timeline, **{self.header: fresh}).status_code, 200)
        self.assertEqual(self.browser.get(timeline, **{self.header: fresh},
                                          HTTP_AUTHORIZATION="Bearer unused").status_code, 403)

    def test_signing_back_into_the_same_account_invalidates_the_old_page(self):
        self.browser.logout()
        fresh = self.open_as(self.patient)
        self.assertNotEqual(fresh, self.old_stamp)
        url = "/api/v1/profile/"
        self.assertEqual(self.browser.get(url, **{self.header: self.old_stamp}).status_code, 403)
        self.assertEqual(self.browser.get(url, **{self.header: fresh}).status_code, 200)
        self.browser.logout()
        denied = self.browser.get(url, **{self.header: fresh})
        self.assertEqual(denied.json()["errors"], "cabinet_session_changed")

    def test_native_report_post_requires_current_stamp_and_csrf(self):
        fresh = self.open_as(self.other)
        Measurement.objects.create(owner=self.other, client_id=uuid4(), type="weight", unit="kg", value=93,
                                   measured_at=timezone.now())
        url = "/api/v1/reports/health/"
        csrf = self.browser.cookies["csrftoken"].value

        def submit(stamp, **options):
            body = {"cabinet_session": stamp, "type": ["weight", "pulse"], "lang": "uz-Cyrl", **options}
            return self.browser.post(url, urlencode(body, doseq=True),
                                     content_type="application/x-www-form-urlencoded")

        denied = submit(self.old_stamp, csrfmiddlewaretoken=csrf)
        self.assertEqual(denied.status_code, 403)
        self.assertEqual(denied.json()["errors"], "cabinet_session_changed")
        self.assertNotContains(denied, "93.00", status_code=403)
        self.assertEqual(submit(fresh).status_code, 403)
        self.assertFalse(AuditEvent.objects.filter(action="export").exists())

        downloaded = submit(fresh, csrfmiddlewaretoken=csrf)
        self.assertContains(downloaded, "weight,kg,93.00")
        self.assertEqual(AuditEvent.objects.filter(owner_id=self.other.pk, action="export").count(), 1)
