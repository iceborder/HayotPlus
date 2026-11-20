from datetime import timedelta
from unittest.mock import patch
from uuid import uuid4

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.utils import timezone
from rest_framework.test import APITestCase

from access.models import AuditEvent
from .models import Measurement


class MeasurementApiTests(APITestCase):
    collection = "/api/v1/health/measurements/"
    trends = "/api/v1/health/trends/"
    consents = "/api/v1/consents/"

    @classmethod
    def setUpTestData(cls):
        users = get_user_model().objects
        cls.patient = users.create_user("synthetic-health-owner")
        cls.other = users.create_user("synthetic-health-stranger")
        cls.doctor = users.create_user("synthetic-health-doctor")
        cls.doctor.groups.add(Group.objects.create(name="doctor"))

    def setUp(self):
        self.client.force_authenticate(self.patient)
        self.instant = timezone.now() - timedelta(minutes=5)
        self.reading = {
            "client_id": str(uuid4()), "type": "blood_pressure", "unit": "mmHg",
            "measured_at": self.instant.isoformat(), "systolic": 135, "diastolic": 85, "pulse": 72,
        }

    def create_reading(self, **changes):
        return self.client.post(self.collection, {**self.reading, **changes}, format="json")

    def grant(self):
        response = self.client.post(self.consents, {
            "grantee_id": self.doctor.pk, "scope": "measurements:read",
            "expires_at": (timezone.now() + timedelta(hours=1)).isoformat(),
        }, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        return response.data["id"]

    def test_manual_entry_and_retry(self):
        first = self.create_reading()
        self.assertEqual(first.status_code, 201, first.data)
        self.assertEqual(first.data["source"], "manual")
        self.assertEqual(first.data["quality"], "user_reported")
        self.assertEqual(first.data["pulse_unit"], "bpm")
        self.assertTrue(first.data["measured_at"].endswith("Z"))
        replay = self.create_reading()
        self.assertEqual(replay.status_code, 200)
        self.assertEqual(replay.data["id"], first.data["id"])
        self.assertEqual(self.create_reading(pulse=73).status_code, 409)
        omitted = self.reading.copy()
        del omitted["pulse"]
        self.assertEqual(self.client.post(self.collection, omitted, format="json").status_code, 409)
        self.assertEqual(Measurement.objects.count(), 1)
        self.client.force_authenticate(self.other)
        self.assertEqual(self.create_reading().status_code, 201)

    def test_suspicious_values_require_user_confirmation(self):
        for changes in ({"systolic": 300}, {"diastolic": 180}):
            with self.subTest(changes=changes):
                response = self.create_reading(**changes)
                self.assertEqual(response.status_code, 400)
                self.assertIn("confirmation_required", response.data["errors"]["confirmed"])
        self.assertFalse(Measurement.objects.exists())
        response = self.create_reading(systolic=300, confirmed=True)
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["quality"], "user_reconfirmed")

    def test_scalar_types_units_and_shape(self):
        cases = [("pulse", "bpm", 72), ("glucose", "mmol/L", "5.20"), ("temperature", "°C", "36.5"),
                 ("weight", "kg", 67), ("spo2", "%", 97)]
        for kind, unit, value in cases:
            with self.subTest(kind=kind):
                body = {"client_id": str(uuid4()), "type": kind, "unit": unit, "value": value,
                        "measured_at": self.instant.isoformat()}
                self.assertEqual(self.client.post(self.collection, body, format="json").status_code, 201)
                self.assertEqual(self.client.post(self.collection, {**body, "unit": "x"}, format="json").status_code, 400)
                self.assertEqual(self.client.post(self.collection, {**body, "systolic": 123}, format="json").status_code, 400)
        self.assertEqual(Measurement.objects.count(), 5)

    def test_reject_ambiguous_time_and_patient_override(self):
        self.assertEqual(self.create_reading(measured_at="2026-11-19T08:10:00").status_code, 400)
        self.assertEqual(self.create_reading(measured_at=(self.instant + timedelta(days=1)).isoformat()).status_code, 400)
        self.assertEqual(self.create_reading(owner_id=self.other.pk).status_code, 400)
        self.assertFalse(Measurement.objects.exists())

    def test_history_filters_and_pagination_shape(self):
        recent = self.create_reading().data
        older = self.create_reading(client_id=str(uuid4()), measured_at=(self.instant - timedelta(days=20)).isoformat()).data
        for days, ids in ((7, [recent["id"]]), (30, [recent["id"], older["id"]]),
                          (90, [recent["id"], older["id"]])):
            with self.subTest(days=days):
                response = self.client.get(self.trends, {"period": days, "type": "blood_pressure"})
                self.assertEqual([row["id"] for row in response.data["results"]], ids)
                self.assertIn("next", response.data)
        self.assertEqual(self.client.get(self.trends, {"period": 7, "type": "weight"}).data["results"], [])
        self.assertEqual(self.client.get(self.trends, {"period": 365}).status_code, 400)

    def test_object_and_collections_obey_consent(self):
        detail = self.collection + str(self.create_reading().data["id"]) + "/"
        routes = [(detail, {}), (self.collection, {"patient_id": self.patient.pk}),
                  (self.trends, {"patient_id": self.patient.pk})]
        grant_id = self.grant()
        for route, query in routes:
            with self.subTest(route=route):
                self.client.force_authenticate(self.other)
                self.assertEqual(self.client.get(route, query).status_code, 404)
                self.client.force_authenticate(self.doctor)
                self.assertEqual(self.client.get(route, query).status_code, 200)
        self.assertEqual(self.create_reading().status_code, 403)
        self.client.force_authenticate(self.patient)
        self.assertEqual(self.client.delete(f"{self.consents}{grant_id}/").status_code, 204)
        self.client.force_authenticate(self.doctor)
        for route, query in routes:
            self.assertEqual(self.client.get(route, query).status_code, 403)

    def test_expiry_closes_access(self):
        detail = self.collection + str(self.create_reading().data["id"]) + "/"
        self.grant()
        self.client.force_authenticate(self.doctor)
        future = timezone.now() + timedelta(hours=2)
        with patch("django.utils.timezone.now", return_value=future):
            self.assertEqual(self.client.get(detail).status_code, 403)

    def test_foreign_detail_and_unknown_detail_return_same_problem(self):
        pk = self.create_reading().data["id"]
        self.client.force_authenticate(self.other)
        foreign = self.client.get(f"{self.collection}{pk}/")
        missing = self.client.get(f"{self.collection}{uuid4()}/")
        self.assertEqual(foreign.status_code, 404)
        self.assertEqual(foreign.data, missing.data)
        self.assertTrue(AuditEvent.objects.filter(owner_id=self.patient.pk, actor_id=self.other.pk,
                                                 object_id=pk, action="denied").exists())
