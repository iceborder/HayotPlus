from uuid import uuid4

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.utils import timezone
from rest_framework.test import APIClient, APITestCase

from access.models import AuditEvent, SosEvent


class SosEventTests(APITestCase):
    path = "/api/v1/sos/"

    def setUp(self):
        self.patient = get_user_model().objects.create_user(username="synthetic-sos")
        self.payload = {
            "client_id": str(uuid4()), "started_at": timezone.now().isoformat(), "outcome": "dialer_requested",
        }

    def test_patient_scope_identical_replay_and_append_only_audit(self):
        self.assertEqual(self.client.post(self.path, self.payload, format="json").status_code, 401)
        self.client.force_authenticate(self.patient)
        first = self.client.post(self.path, self.payload, format="json")
        self.assertEqual(first.status_code, 201)
        replay = self.client.post(self.path, self.payload, format="json")
        self.assertEqual(replay.status_code, 200)
        self.assertEqual(replay.json(), first.json())
        conflicting = self.client.post(self.path, {**self.payload, "outcome": "cancelled"}, format="json")
        self.assertEqual(conflicting.status_code, 409)
        self.assertEqual(conflicting["Content-Type"], "application/problem+json")
        self.assertEqual(SosEvent.objects.count(), 1)
        self.assertEqual(
            AuditEvent.objects.get(owner_id=self.patient.pk, object_type="sos_event").object_id, first.json()["id"],
        )

        other = get_user_model().objects.create_user(username="synthetic-other-sos")
        self.client.force_authenticate(other)
        second = self.client.post(self.path, self.payload, format="json")
        self.assertEqual(second.status_code, 201)
        self.assertNotEqual(second.json()["id"], first.json()["id"])
        self.assertEqual(self.client.get(self.path).status_code, 405)

    def test_scope_invalid_location_claims_and_session_csrf(self):
        staff = get_user_model().objects.create_user(username="synthetic-staff-sos")
        staff.groups.add(Group.objects.create(name="clinic"))
        self.client.force_authenticate(staff)
        self.assertEqual(self.client.post(self.path, self.payload, format="json").status_code, 403)
        self.client.force_authenticate(self.patient)
        for extra in ({"latitude": 41.1}, {"outcome": "call_completed"}, {"started_at": "2026-11-23T15:00:00"}):
            self.assertEqual(self.client.post(self.path, {**self.payload, **extra}, format="json").status_code, 400)

        browser = APIClient(enforce_csrf_checks=True, REMOTE_ADDR="127.0.0.1")
        browser.force_login(self.patient)
        browser.get("/")
        result = browser.post(self.path, self.payload, format="json")
        self.assertEqual(result.status_code, 403)
        result = browser.post(self.path, {**self.payload, "outcome": "cancelled"}, format="json",
                              HTTP_X_CSRFTOKEN=browser.cookies["csrftoken"].value)
        self.assertEqual(result.status_code, 201)
        self.assertEqual(SosEvent.objects.get().outcome, "cancelled")
