from uuid import uuid4

from django.contrib.auth.models import Group, User
from django.test import override_settings
from rest_framework.test import APITestCase

from access.models import AuditEvent

from .models import CatalogVerification


@override_settings(ROOT_URLCONF="appointments.test_urls")
class CatalogDraftTests(APITestCase):
    catalog = "/api/v1/admin/catalog/"

    def setUp(self):
        self.patient = User.objects.create_user(username="catalog-draft-patient")
        self.moderator = User.objects.create_user(username="catalog-draft-moderator")
        self.moderator.groups.add(Group.objects.create(name="catalog-admin"))
        self.clinic = {
            "draft_id": str(uuid4()), "name": "Test clinic", "address": "Fixture street",
            "district": "yunusobod", "synthetic": False,
        }

    def test_draft_creation_is_role_scoped_and_retries_keep_the_same_row(self):
        endpoint = self.catalog + "clinics/"
        self.client.force_authenticate(self.patient)
        self.assertEqual(self.client.post(endpoint, self.clinic, format="json").status_code, 403)
        self.client.force_authenticate(self.moderator)
        preverified = {**self.clinic, "verified": True}
        self.assertEqual(self.client.post(endpoint, preverified, format="json").status_code, 400)
        created = self.client.post(endpoint, self.clinic, format="json")
        self.assertEqual(created.status_code, 201)
        self.assertFalse(created.json()["verified"])
        replay = self.client.post(endpoint, self.clinic, format="json")
        self.assertEqual(replay.status_code, 200)
        self.assertEqual(replay.json(), created.json())
        self.assertEqual(self.client.post(endpoint, {**self.clinic, "name": "Changed"}, format="json").status_code, 409)
        self.assertEqual(AuditEvent.objects.filter(object_type="catalog_clinics", action="create").count(), 1)

    def test_working_catalog_requires_manual_evidence_on_both_entities(self):
        self.client.force_authenticate(self.moderator)
        clinic = self.client.post(self.catalog + "clinics/", self.clinic, format="json").json()["id"]
        doctor_input = {"draft_id": str(uuid4()), "clinic_id": clinic, "name": "Test doctor", "specialty": "primary",
                        "languages": ["uz-Latn", "ru"]}
        doctor = self.client.post(self.catalog + "doctors/", doctor_input, format="json").json()["id"]
        self.assertEqual(self.client.post(self.catalog + "doctors/", doctor_input, format="json").status_code, 200)
        evidence = {"verified": True, "reference": "fixture-only", "source_url": "https://example.invalid/register"}
        doctor_path = self.catalog + f"doctors/{doctor}/"
        clinic_path = self.catalog + f"clinics/{clinic}/"
        self.assertEqual(self.client.patch(doctor_path, {"verified": True}, format="json").status_code, 400)
        self.assertEqual(self.client.patch(clinic_path, {"verified": True}, format="json").status_code, 400)
        weak = {**evidence, "source_url": "http://example.invalid/register"}
        self.assertEqual(self.client.patch(clinic_path, weak, format="json").status_code, 400)
        self.assertEqual(self.client.patch(doctor_path, evidence, format="json").status_code, 200)

        self.client.force_authenticate(self.patient)
        self.assertEqual(self.client.get("/api/v1/doctors").json()["results"], [])
        self.client.force_authenticate(self.moderator)
        self.assertEqual(self.client.patch(clinic_path, evidence, format="json").status_code, 200)
        self.assertEqual(self.client.patch(clinic_path, evidence, format="json").status_code, 200)
        self.assertEqual(CatalogVerification.objects.count(), 2)
        self.assertEqual(CatalogVerification.objects.filter(audit__actor_id=self.moderator.pk).count(), 2)
        review, = self.client.get(self.catalog).json()["doctors"]
        self.assertEqual(review["clinic_name"], self.clinic["name"])
        self.assertEqual(review["evidence"]["reference"], evidence["reference"])

        self.client.force_authenticate(self.patient)
        visible, = self.client.get("/api/v1/doctors").json()["results"]
        self.assertEqual(visible["id"], doctor)
        self.assertNotIn("evidence", visible)

        self.client.force_authenticate(self.moderator)
        self.assertEqual(self.client.patch(clinic_path, {"verified": False}, format="json").status_code, 200)
        self.client.force_authenticate(self.patient)
        self.assertEqual(self.client.get("/api/v1/doctors").json()["results"], [])
