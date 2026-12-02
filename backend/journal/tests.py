from datetime import timedelta
from uuid import uuid4

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from access.models import AuditEvent
from environment.air import DEMO_DISTRICT, DEMO_SOURCE, DEMO_STATION
from environment.models import DemoAirObservation
from health.models import Measurement

from .models import Symptom


class JournalTests(TestCase):
    symptoms = "/api/v1/health/symptoms/"
    timeline = "/api/v1/health/timeline/"
    medical = "/api/v1/profile/medical/"

    def setUp(self):
        self.owner = get_user_model().objects.create_user(username="journal-owner")
        self.other = get_user_model().objects.create_user(username="journal-other")
        self.client = APIClient()
        self.client.force_authenticate(self.owner)
        self.now = timezone.now() - timedelta(minutes=1)

    def payload(self):
        return {"client_id": str(uuid4()), "kind": "cough", "severity": 2,
                "occurred_at": self.now.isoformat(), "note": "Synthetic example"}

    def test_symptom_validates_and_replays_without_a_duplicate(self):
        payload = self.payload()
        first = self.client.post(self.symptoms, payload, format="json")
        self.assertEqual(first.status_code, 201)
        result = self.client.post(self.symptoms, payload, format="json")
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.json()["id"], first.json()["id"])
        self.assertEqual(self.client.post(self.symptoms, {**payload, "severity": 5}, format="json").status_code, 409)
        for invalid in ({"severity": 0}, {"kind": "unknown"}, {"note": "x" * 501}, {"owner": self.other.pk},
                        {"occurred_at": (self.now + timedelta(days=1)).isoformat()}):
            self.assertEqual(self.client.post(self.symptoms, {**payload, **invalid}, format="json").status_code, 400)
        self.assertEqual(Symptom.objects.count(), 1)
        self.assertEqual(list(AuditEvent.objects.filter(object_type="symptom").order_by("id").values_list("action", flat=True)),
                         ["create", "replay"])

    def test_timeline_orders_three_kinds_and_excludes_other_owners(self):
        self.client.post(self.symptoms, self.payload(), format="json")
        for user in (self.owner, self.other):
            Measurement.objects.create(owner=user, client_id=uuid4(), type="pulse", value=72, unit="bpm",
                                       measured_at=self.now - timedelta(hours=2))
        DemoAirObservation.objects.create(district=DEMO_DISTRICT, source=DEMO_SOURCE, station=DEMO_STATION,
                                          quality="synthetic", value="12.0", unit="µg/m³", averaging_minutes=60,
                                          observed_at=self.now - timedelta(hours=1))
        response = self.client.get(self.timeline, {"period": 7})
        self.assertEqual(response.status_code, 200)
        self.assertIn("no-store", response.headers["Cache-Control"])
        data = response.json()["results"]
        self.assertEqual([row["kind"] for row in data], ["symptom", "air", "measurement"])
        self.assertEqual(data[1]["entry"]["quality"], "synthetic")
        self.assertEqual(self.client.get(self.timeline, {"patient_id": self.other.pk}).status_code, 400)
        self.client.force_authenticate(self.other)
        self.assertEqual([item["kind"] for item in self.client.get(self.timeline).json()["results"]], ["air", "measurement"])

    def test_medical_profile_is_owner_only_and_validates_groups(self):
        empty = {"conditions": "", "allergies": "", "medications": "", "risk_groups": []}
        self.assertEqual(self.client.get(self.medical).json(), empty)
        payload = {**empty, "conditions": "Synthetic test", "risk_groups": ["outdoor_work", "outer"]}
        self.assertEqual(self.client.put(self.medical, payload, format="json").status_code, 400)
        payload["risk_groups"] = ["outdoor_work", "child", "child"]
        self.assertEqual(self.client.put(self.medical, payload, format="json").status_code, 200)
        self.assertEqual(self.client.get(self.medical).json(), {**payload, "risk_groups": ["child", "outdoor_work"]})
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.get(self.medical).json(), empty)
        self.other.groups.add(Group.objects.create(name="doctor"))
        self.assertEqual(self.client.get(self.medical).status_code, 403)
        self.assertEqual(self.client.get(self.timeline).status_code, 403)
        self.assertEqual(self.client.post(self.symptoms, self.payload(), format="json").status_code, 403)
