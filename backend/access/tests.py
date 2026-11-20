from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.db import DatabaseError, connection, transaction
from django.utils import timezone
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.test import APITestCase

from .models import MEASUREMENTS_READ, AuditEvent, ConsentGrant
from .services import authorize_measurement_read, record_access


class ConsentTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        user = get_user_model().objects
        cls.patient = user.create_user("synthetic-owner")
        cls.doctor = user.create_user("synthetic-clinician")
        cls.doctor.groups.add(Group.objects.create(name="doctor"))
        cls.other = user.create_user("synthetic-other")
        cls.admin = user.create_user("synthetic-admin", is_staff=True, is_superuser=True)

    def payload(self):
        return {
            "grantee_id": self.doctor.pk,
            "scope": MEASUREMENTS_READ,
            "expires_at": (timezone.now() + timedelta(days=1)).isoformat(),
        }

    def post_grant(self, **overrides):
        self.client.force_authenticate(self.patient)
        return self.client.post("/api/v1/consents/", {**self.payload(), **overrides}, format="json")

    def test_revocation_and_owner_access_history(self):
        response = self.post_grant()
        self.assertEqual(response.status_code, 201, response.data)
        grant = authorize_measurement_read(self.doctor, self.patient.pk)
        record_access(actor=self.doctor, owner_id=self.patient.pk, action="read", object_type="measurement",
                      object_id="synthetic-ref", consent=grant)
        history = self.client.get("/api/v1/audit/")
        event = history.data["results"][0]
        self.assertEqual((event["actor_id"], event["consent_id"], event["object_id"]),
                         (self.doctor.pk, response.data["id"], "synthetic-ref"))
        self.assertIn("at", event)
        self.assertEqual(set(event), {"id", "actor_id", "consent_id", "action", "object_type", "object_id", "at"})
        self.assertEqual(self.client.delete(f"/api/v1/consents/{grant.pk}/").status_code, 204)
        self.assertEqual(self.client.delete(f"/api/v1/consents/{grant.pk}/").status_code, 204)
        with self.assertRaises(PermissionDenied):
            authorize_measurement_read(self.doctor, self.patient.pk)
        self.assertEqual(AuditEvent.objects.filter(action="revoke").count(), 1)
        self.assertTrue(AuditEvent.objects.filter(action="denied", actor_id=self.doctor.pk, consent=grant).exists())

    def test_invalid_scope_recipient_time_and_owner_spoofing(self):
        for invalid in [
            {"scope": "all"}, {"grantee_id": self.patient.pk}, {"grantee_id": self.admin.pk},
            {"owner_id": self.other.pk}, {"expires_at": "2001-01-01T00:00:00Z"},
            {"expires_at": "2099-01-01T00:00:00"}, {"expires_at": "wrong"},
        ]:
            with self.subTest(invalid=invalid):
                self.assertEqual(self.post_grant(**invalid).status_code, 400)
        self.assertFalse(ConsentGrant.objects.exists())

    def test_duplicate_and_regrant_after_expiry(self):
        response = self.post_grant()
        self.assertEqual(response.status_code, 201)
        self.assertEqual(self.post_grant().status_code, 409)
        old_grant = ConsentGrant.objects.get(pk=response.data["id"])
        after_expiration = old_grant.expires_at + timedelta(seconds=1)
        with patch("access.services.timezone.now", return_value=after_expiration):
            with self.assertRaises(PermissionDenied):
                authorize_measurement_read(self.doctor, self.patient.pk)
            response = self.post_grant()
            self.assertEqual(response.status_code, 201, response.data)
        old_grant.refresh_from_db()
        self.assertFalse(old_grant.current)
        self.assertIsNone(old_grant.revoked_at)
        self.assertEqual(authorize_measurement_read(self.doctor, self.patient.pk).pk, response.data["id"])

    def test_foreign_records_and_superusers(self):
        grant = self.post_grant().data["id"]
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.get("/api/v1/consents/").data["results"], [])
        self.assertEqual(self.client.get("/api/v1/audit/?owner_id=" + str(self.patient.pk)).data["results"][0]["actor_id"], self.other.pk)
        self.assertEqual(self.client.delete(f"/api/v1/consents/{grant}/").status_code, 404)
        self.assertIsNone(ConsentGrant.objects.get(pk=grant).revoked_at)
        for actor in (self.other, self.admin):
            with self.assertRaises(NotFound):
                authorize_measurement_read(actor, self.patient.pk, "measurement", "synthetic-foreign")
            self.assertTrue(AuditEvent.objects.filter(actor_id=actor.pk, owner_id=self.patient.pk, action="denied").exists())
        self.client.force_authenticate(self.doctor)
        self.assertEqual(self.client.get("/api/v1/audit/").status_code, 403)
        self.assertEqual(self.client.post("/api/v1/consents/", self.payload(), format="json").status_code, 403)

    def test_demoted_doctor_loses_read_access(self):
        self.assertEqual(self.post_grant().status_code, 201)
        self.doctor.groups.clear()
        with self.assertRaises(NotFound):
            authorize_measurement_read(self.doctor, self.patient.pk)

    def test_audit_database_rejects_bulk_updates_and_deletes(self):
        self.assertEqual(self.post_grant().status_code, 201)
        event = AuditEvent.objects.first()
        with self.assertRaises(DatabaseError), transaction.atomic():
            AuditEvent.objects.filter(pk=event.pk).update(action="rewrite")
        with self.assertRaises(DatabaseError), transaction.atomic():
            AuditEvent.objects.filter(pk=event.pk).delete()
        if connection.vendor == "sqlite":
            with self.assertRaises(DatabaseError), transaction.atomic(), connection.cursor() as cursor:
                cursor.execute(
                    "INSERT OR REPLACE INTO access_auditevent SELECT * FROM access_auditevent WHERE id=%s",
                    [event.pk],
                )
        if connection.vendor == "postgresql":
            with self.assertRaises(DatabaseError), transaction.atomic(), connection.cursor() as cursor:
                cursor.execute("TRUNCATE TABLE access_auditevent")
        self.assertEqual(AuditEvent.objects.get(pk=event.pk).action, "create")

    def test_profile_requires_authentication_and_returns_own_role(self):
        self.assertIn(self.client.get("/api/v1/profile/").status_code, (401, 403))
        self.client.force_authenticate(self.doctor)
        response = self.client.get("/api/v1/profile/", {"id": self.patient.pk})
        self.assertEqual(response.data, {"id": self.doctor.pk, "username": self.doctor.username, "role": "doctor"})
