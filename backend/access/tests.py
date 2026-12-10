from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.db import DatabaseError, connection, transaction
from django.utils import timezone
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.test import APIClient, APITestCase

from .models import MEASUREMENTS_READ, AuditEvent, ConsentGrant, OtpChallenge, PhoneIdentity, RevokedRefresh
from .services import (
    OTP_MAX_ATTEMPTS,
    OTP_MAX_REQUESTS_PER_WINDOW,
    OTP_RESEND_COOLDOWN,
    authorize_measurement_read,
    record_access,
)
from .sms import FakeSmsAdapter


class OtpTests(APITestCase):
    request_url = "/api/v1/auth/otp/request/"
    verify_url = "/api/v1/auth/otp/verify/"
    phone = "+998 90 123 45 67"

    def setUp(self):
        FakeSmsAdapter.outbox.clear()
        self.addCleanup(FakeSmsAdapter.outbox.clear)

    def request_code(self, phone=None):
        return self.client.post(self.request_url, {"phone": phone or self.phone}, format="json")

    def verify(self, response, code=None, phone=None):
        return self.client.post(
            self.verify_url,
            {
                "challenge_id": response.data["challenge_id"],
                "phone": phone or self.phone,
                "code": code or FakeSmsAdapter.outbox[-1].code,
            },
            format="json",
        )

    def test_request_hashes_code_and_verify_returns_working_jwt_once(self):
        requested = self.request_code()
        self.assertEqual(requested.status_code, 202, requested.data)
        self.assertEqual(set(requested.data), {"challenge_id", "expires_at", "retry_after_seconds"})
        self.assertNotIn(FakeSmsAdapter.outbox[0].code, str(requested.data))
        challenge = OtpChallenge.objects.get(pk=requested.data["challenge_id"])
        self.assertNotEqual(challenge.code_hash, FakeSmsAdapter.outbox[0].code)
        self.assertFalse(challenge.identity.user.is_active)

        verified = self.verify(requested)
        self.assertEqual(verified.status_code, 200, verified.data)
        self.assertEqual(verified.data["token_type"], "Bearer")
        self.assertEqual(verified.data["expires_in"], 900)
        self.assertTrue(verified.data["created"])
        challenge.refresh_from_db()
        self.assertIsNotNone(challenge.used_at)
        self.assertEqual(self.verify(requested).status_code, 400)

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {verified.data['access']}")
        profile = self.client.get("/api/v1/profile/")
        self.assertEqual(profile.status_code, 200, profile.data)
        self.assertEqual(profile.data["id"], verified.data["user_id"])
        refreshed = self.client.post(
            "/api/v1/auth/token/refresh/", {"refresh": verified.data["refresh"]}, format="json"
        )
        self.assertEqual(refreshed.status_code, 200, refreshed.data)
        self.assertIn("access", refreshed.data)
        self.assertTrue(AuditEvent.objects.filter(owner_id=verified.data["user_id"], action="login").exists())

    def test_expiry_phone_binding_replacement_and_malformed_input(self):
        requested = self.request_code()
        code = FakeSmsAdapter.outbox[-1].code
        challenge = OtpChallenge.objects.get(pk=requested.data["challenge_id"])
        with patch("access.services.timezone.now", return_value=challenge.expires_at):
            self.assertEqual(self.verify(requested, code=code).status_code, 400)

        with patch("access.services.timezone.now", return_value=challenge.created_at + OTP_RESEND_COOLDOWN):
            replacement = self.request_code(phone="901234567")
        self.assertEqual(replacement.status_code, 202, replacement.data)
        self.assertEqual(PhoneIdentity.objects.count(), 1)
        self.assertEqual(self.verify(requested, code=code).status_code, 400)
        self.assertEqual(self.verify(replacement, phone="+998 91 000 00 00").status_code, 400)
        for payload in ({}, {"phone": "+7 900 000 00 00"}, {"phone": self.phone, "extra": "x"}):
            with self.subTest(payload=payload):
                self.assertEqual(self.client.post(self.request_url, payload, format="json").status_code, 400)

    def test_browser_verification_enforces_csrf_and_sets_session_without_returning_tokens(self):
        requested = self.request_code()
        browser = APIClient(enforce_csrf_checks=True, REMOTE_ADDR="127.0.0.1")
        browser.get("/")
        csrf = browser.cookies["csrftoken"].value
        payload = {"phone": self.phone, "code": FakeSmsAdapter.outbox[-1].code,
                   "challenge_id": requested.data["challenge_id"]}
        path = "/api/v1/auth/otp/session/"
        self.assertEqual(browser.post(path, payload, format="json").status_code, 403)
        result = browser.post(path, payload, format="json", HTTP_X_CSRFTOKEN=csrf)
        self.assertEqual(result.status_code, 200)
        self.assertEqual(set(result.data), {"user_id"})
        self.assertNotEqual(browser.cookies["csrftoken"].value, csrf)
        self.assertEqual(browser.get("/api/v1/profile/").json()["id"], result.data["user_id"])
        self.assertEqual(self.verify(requested).status_code, 400)

    def test_revocation_keeps_no_token_and_revoked_refresh_cannot_mint_access(self):
        verified = self.verify(self.request_code())
        payload = {"refresh": verified.data["refresh"]}
        self.assertEqual(self.client.post("/api/v1/auth/token/revoke/", payload, format="json").status_code, 204)
        self.assertEqual(self.client.post("/api/v1/auth/token/revoke/", payload, format="json").status_code, 204)
        self.assertEqual(self.client.post("/api/v1/auth/token/refresh/", payload, format="json").status_code, 401)
        self.assertEqual(RevokedRefresh.objects.count(), 1)
        self.assertEqual(AuditEvent.objects.filter(action="revoke", object_type="refresh_session").count(), 1)

    def test_disabled_existing_phone_account_stays_disabled(self):
        requested = self.request_code()
        verified = self.verify(requested)
        user = get_user_model().objects.get(pk=verified.data["user_id"])
        user.is_active = False
        user.save(update_fields=["is_active"])
        first = OtpChallenge.objects.get(pk=requested.data["challenge_id"])
        with patch("access.services.timezone.now", return_value=first.created_at + OTP_RESEND_COOLDOWN):
            next_code = self.request_code()
        self.assertEqual(self.verify(next_code).status_code, 400)
        user.refresh_from_db()
        self.assertFalse(user.is_active)

    def test_wrong_code_attempts_are_persisted_and_lock_challenge(self):
        requested = self.request_code()
        actual = FakeSmsAdapter.outbox[-1].code
        wrong = "000000" if actual != "000000" else "111111"
        for attempt in range(OTP_MAX_ATTEMPTS):
            response = self.verify(requested, code=wrong)
            self.assertEqual(response.status_code, 400, (attempt, response.data))
        challenge = OtpChallenge.objects.get(pk=requested.data["challenge_id"])
        self.assertEqual(challenge.attempts, OTP_MAX_ATTEMPTS)
        self.assertIsNotNone(challenge.invalidated_at)
        self.assertEqual(self.verify(requested, code=actual).status_code, 400)

    def test_resend_cooldown_and_hourly_limit(self):
        first = self.request_code()
        self.assertEqual(first.status_code, 202)
        self.assertEqual(self.request_code().status_code, 429)
        current = OtpChallenge.objects.get(pk=first.data["challenge_id"]).created_at
        for _ in range(OTP_MAX_REQUESTS_PER_WINDOW - 1):
            current += OTP_RESEND_COOLDOWN
            with patch("access.services.timezone.now", return_value=current):
                self.assertEqual(self.request_code().status_code, 202)
        current += OTP_RESEND_COOLDOWN
        with patch("access.services.timezone.now", return_value=current):
            self.assertEqual(self.request_code().status_code, 429)
        self.assertEqual(len(FakeSmsAdapter.outbox), OTP_MAX_REQUESTS_PER_WINDOW)

    def test_otp_jwt_can_create_revoke_consent_and_read_audit(self):
        doctor = get_user_model().objects.create_user("synthetic-otp-doctor")
        doctor.groups.add(Group.objects.create(name="doctor"))
        requested = self.request_code()
        verified = self.verify(requested)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {verified.data['access']}")
        grant = self.client.post(
            "/api/v1/consents/",
            {
                "grantee_id": doctor.pk,
                "scope": MEASUREMENTS_READ,
                "expires_at": (timezone.now() + timedelta(hours=1)).isoformat(),
            },
            format="json",
        )
        self.assertEqual(grant.status_code, 201, grant.data)
        self.assertEqual(self.client.delete(f"/api/v1/consents/{grant.data['id']}/").status_code, 204)
        audit = self.client.get("/api/v1/audit/")
        self.assertEqual(audit.status_code, 200, audit.data)
        self.assertTrue(any(row["action"] == "revoke" for row in audit.data["results"]))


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


class PlacesTests(APITestCase):
    def test_patient_can_save_clear_and_read_only_their_manual_districts(self):
        user_model = get_user_model()
        patient = user_model.objects.create_user(username="synthetic-places-patient")
        other = user_model.objects.create_user(username="synthetic-places-other")
        path = "/api/v1/profile/places/"
        self.client.force_authenticate(patient)
        self.assertEqual(self.client.get(path).json(), {"home": "", "work": "", "school": ""})
        self.assertEqual(self.client.patch(path, {"home": "yunusobod", "work": "chilonzor"}, format="json").status_code, 200)
        self.assertEqual(self.client.patch(path, {"school": "mirobod", "latitude": 41.2}, format="json").status_code, 400)
        self.assertEqual(self.client.patch(path, {"school": "unknown"}, format="json").status_code, 400)
        response = self.client.patch(path, {"work": ""}, format="json")
        self.assertEqual(response.json(), {"home": "yunusobod", "work": "", "school": ""})
        self.client.force_authenticate(other)
        self.assertEqual(self.client.get(path).json()["home"], "")
        other.groups.add(Group.objects.create(name="clinic"))
        self.assertEqual(self.client.get(path).status_code, 403)
