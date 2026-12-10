from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from django.contrib.auth.models import Group, User
from django.utils import timezone as clock
from django.test import override_settings
from rest_framework.test import APITestCase

from appointments.models import Appointment, Clinic, Doctor, Slot
from access.models import AuditEvent, PatientPlaces
from .models import Broadcast, BroadcastFeedback


@override_settings(ROOT_URLCONF="appointments.test_urls")
class ReminderTests(APITestCase):
    prefs = "/api/v1/notifications/preferences/"
    inbox = "/api/v1/notifications/appointment-reminders/"

    def test_settings_are_private_and_quiet_hours_use_tashkent_time(self):
        patient = User.objects.create_user(username="synthetic-reminder-patient")
        other = User.objects.create_user(username="synthetic-reminder-other")
        self.client.force_authenticate(patient)
        self.assertEqual(self.client.get(self.prefs).json(),
                         {"in_app": True, "quiet_start": "22:00", "quiet_end": "07:00"})
        self.assertEqual(self.client.put(self.prefs, {"push": True}, format="json").status_code, 400)
        clinic = Clinic.objects.create(name="Demo", district="yunusobod", address="Demo address")
        doctor = Doctor.objects.create(clinic=clinic, specialty="primary")
        starts = datetime(2026, 11, 25, 3, 0, tzinfo=timezone.utc)  # 08:00 in Tashkent
        slot = Slot.objects.create(doctor=doctor, starts_at=starts, price_uzs=0)
        visit = Appointment.objects.create(patient=patient, slot=slot, starts_at=starts, price_uzs=0,
                                          state="confirmed", hold_until=starts - timedelta(days=2))
        with patch("notifications.views.timezone.now", return_value=starts - timedelta(hours=2)):
            self.assertEqual(self.client.get(self.inbox).json(), {"results": []})
        with patch("notifications.views.timezone.now", return_value=starts - timedelta(minutes=59)):
            reminder, = self.client.get(self.inbox).json()["results"]
            self.assertEqual(reminder["appointment_id"], str(visit.pk))
            self.assertEqual(reminder["offset_hours"], 2)
            self.assertEqual(reminder["address"], "Demo address")
            self.assertEqual(reminder["district"], "yunusobod")
            self.assertFalse(reminder["synthetic"])
            self.client.force_authenticate(other)
            self.assertEqual(self.client.get(self.inbox).json(), {"results": []})
            self.client.force_authenticate(patient)
            self.assertEqual(self.client.put(self.prefs, {"in_app": False, "quiet_start": "22:30",
                                                        "quiet_end": "07:30"}, format="json").status_code, 200)
            self.assertEqual(self.client.get(self.inbox).json(), {"results": []})


class BroadcastTests(APITestCase):
    def test_history_labels_expired_and_keeps_ratings_private_and_scoped(self):
        patient, other = [User.objects.create_user(username=f"broadcast-{name}") for name in ("first", "second")]
        PatientPlaces.objects.create(user=patient, home="yunusobod")
        now = clock.now()
        payload = {"original_text": "  Original test text.\n", "source_url": "https://example.invalid/test",
                   "created_by": other, "issued_at": now - timedelta(days=1), "valid_until": now - timedelta(hours=1),
                   "district": "yunusobod"}
        archived = Broadcast.objects.create(**payload, state=Broadcast.State.APPROVED)
        draft = Broadcast.objects.create(**payload, state=Broadcast.State.DRAFT)
        history = "/api/v1/notifications/broadcast-history/"
        feedback = lambda record: f"{history}{record.pk}/feedback/"
        self.client.force_authenticate(patient)
        self.assertEqual(self.client.get("/api/v1/notifications/broadcasts/").json(), {"results": []})
        item, = self.client.get(history).json()["results"]
        self.assertEqual((item["id"], item["original_text"], item["expired"], item["useful"]),
                         (archived.pk, payload["original_text"], True, None))
        self.assertEqual(self.client.put(feedback(draft), {"useful": True}, format="json").status_code, 404)
        for rating in (True, True, False):
            self.assertEqual(self.client.put(feedback(archived), {"useful": rating}, format="json").json(), {"useful": rating})
        self.assertEqual(BroadcastFeedback.objects.count(), 1)
        self.client.force_authenticate(other)
        self.assertEqual(self.client.put(feedback(archived), {"useful": True}, format="json").status_code, 404)
        PatientPlaces.objects.create(user=other, home="yunusobod")
        self.assertIsNone(self.client.get(history).json()["results"][0]["useful"])

    def test_only_approved_region_matched_text_is_visible_and_original_is_preserved(self):
        operator = User.objects.create_user(username="synthetic-operator")
        operator.groups.add(Group.objects.create(name="operator"))
        patient = User.objects.create_user(username="synthetic-approval-patient")
        records = "/api/v1/ops/broadcasts/"
        inbox = "/api/v1/notifications/broadcasts/"
        text = "  Учебная первая строка.\nВторая строка.  "
        payload = {"original_text": text, "source_url": "https://example.invalid/source",
                   "district": "yunusobod", "valid_until": (clock.now() + timedelta(hours=1)).isoformat()}
        self.client.force_authenticate(patient)
        self.assertEqual(self.client.post(records, payload, format="json").status_code, 403)
        self.client.force_authenticate(operator)
        draft = self.client.post(records, payload, format="json")
        self.assertEqual(draft.status_code, 201)
        self.assertEqual(draft.json()["original_text"], text)
        self.assertTrue(draft.json()["synthetic"])
        decision = records + str(draft.json()["id"]) + "/approve/"
        self.client.force_authenticate(patient)
        PatientPlaces.objects.create(user=patient, home="yunusobod")
        self.assertEqual(self.client.post(decision, {"decision": "approve"}, format="json").status_code, 403)
        self.assertEqual(self.client.get(inbox).json()["results"], [])
        self.client.force_authenticate(operator)
        self.assertEqual(self.client.post(decision, {"decision": "approve"}, format="json").status_code, 200)
        self.assertEqual(self.client.post(decision, {"decision": "approve"}, format="json").status_code, 200)
        self.assertEqual(self.client.post(decision, {"decision": "reject"}, format="json").status_code, 409)
        self.assertEqual(AuditEvent.objects.filter(actor_id=operator.pk, action="approved").count(), 1)
        self.client.force_authenticate(patient)
        self.assertEqual(self.client.get(inbox).json()["results"][0]["original_text"], text)
        PatientPlaces.objects.filter(user=patient).update(home="mirobod")
        self.assertEqual(self.client.get(inbox).json()["results"], [])
