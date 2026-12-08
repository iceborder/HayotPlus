from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from io import StringIO
from threading import Barrier
from unittest import skipUnless
from unittest.mock import patch

from django.contrib.auth.models import User
from django.core.management import call_command
from django.db import connection, connections
from django.test import SimpleTestCase, override_settings
from rest_framework.test import APIClient, APITestCase

from appointments.models import Appointment, Clinic, Doctor, Slot

from .models import Preference, ReminderDelivery
from .reminders import release_due_batch


INBOX = "/api/v1/notifications/appointment-reminders/"
NOW = datetime(2026, 11, 25, 9, tzinfo=timezone.utc)  # 14:00 in Tashkent


def create_visits(patient, starts, count=1):
    clinic = Clinic.objects.create(name="Reminder demo", address="Demo address", synthetic=True)
    doctor = Doctor.objects.create(clinic=clinic, specialty="primary")
    visits = []
    for index in range(count):
        at = starts + index * timedelta(minutes=10)
        slot = Slot.objects.create(doctor=doctor, starts_at=at, price_uzs=0)
        visits.append(Appointment.objects.create(
            patient=patient, slot=slot, starts_at=at, state=Appointment.State.CONFIRMED,
            price_uzs=0, hold_until=at - timedelta(days=2),
        ))
    return visits


@override_settings(ROOT_URLCONF="appointments.test_urls")
class ReminderDeliveryTests(APITestCase):
    def setUp(self):
        self.patient = User.objects.create_user(username="reminder-delivery-patient")
        self.client.force_authenticate(self.patient)

    def test_two_lead_times_and_first_presentation_survive_retries(self):
        visit, = create_visits(self.patient, NOW + timedelta(hours=2))
        with patch("notifications.views.timezone.now", return_value=visit.starts_at - timedelta(days=1)):
            earlier, = self.client.get(INBOX).json()["results"]
            self.assertEqual(earlier["offset_hours"], 24)
            self.assertIsNone(earlier["presented_at"])
            self.assertEqual(self.client.get(INBOX).json()["results"], [earlier])

        path = INBOX + earlier["id"] + "/presented/"
        other = User.objects.create_user(username="reminder-delivery-other")
        self.client.force_authenticate(other)
        self.assertEqual(self.client.post(path, {}, format="json").status_code, 404)
        self.assertEqual(self.client.get(INBOX).json()["results"], [])
        self.client.force_authenticate(self.patient)
        self.assertEqual(self.client.post(path, {"delivered": True}, format="json").status_code, 400)
        self.assertIsNone(ReminderDelivery.objects.get(pk=earlier["id"]).presented_at)

        first_presentation = visit.starts_at - timedelta(hours=23)
        with patch("notifications.views.timezone.now", return_value=first_presentation):
            self.assertEqual(self.client.post(path, {}, format="json").status_code, 204)
            first_read, = self.client.get(INBOX).json()["results"]
            self.assertIsNotNone(first_read["presented_at"])
        with patch("notifications.views.timezone.now", return_value=NOW):
            self.assertEqual(self.client.post(path, {}, format="json").status_code, 204)
            later, = self.client.get(INBOX).json()["results"]
            self.assertEqual(later["offset_hours"], 2)
            self.assertNotEqual(later["id"], earlier["id"])
        self.assertEqual(ReminderDelivery.objects.filter(appointment=visit).count(), 2)
        self.assertEqual(ReminderDelivery.objects.get(pk=earlier["id"]).presented_at, first_presentation)

    def test_cancelling_an_issued_reminder_does_not_reset_the_daily_limit(self):
        visits = create_visits(self.patient, NOW + timedelta(hours=1), count=4)
        with patch("notifications.views.timezone.now", return_value=NOW):
            released = self.client.get(INBOX).json()["results"]
            self.assertEqual([row["appointment_id"] for row in released], [str(visit.pk) for visit in visits[:3]])
            self.assertEqual(self.client.get(INBOX).json()["results"], released)
            Appointment.objects.filter(pk=visits[0].pk).update(state=Appointment.State.CANCELLED)
            self.assertEqual(self.client.get(INBOX).json()["results"], released[1:])
        self.assertEqual(ReminderDelivery.objects.filter(appointment__patient=self.patient).count(), 3)

    def test_reading_in_quiet_hours_does_not_release_a_new_reminder(self):
        quiet = NOW.replace(hour=18)  # 23:00 in Tashkent.
        create_visits(self.patient, quiet + timedelta(hours=1, minutes=30))
        with patch("notifications.views.timezone.now", return_value=quiet):
            self.assertEqual(self.client.get(INBOX).json()["results"], [])
        self.assertFalse(ReminderDelivery.objects.filter(appointment__patient=self.patient).exists())

    def test_scheduled_pass_releases_without_open_inbox_and_respects_preferences_and_pages(self):
        another = User.objects.create_user(username="reminder-schedule-another")
        disabled = User.objects.create_user(username="reminder-schedule-disabled")
        inactive = User.objects.create_user(username="reminder-schedule-inactive", is_active=False)
        Preference.objects.create(user=disabled, in_app=False)
        visits = create_visits(self.patient, NOW + timedelta(hours=1), count=4)
        create_visits(another, NOW + timedelta(hours=1))
        create_visits(disabled, NOW + timedelta(hours=1))
        create_visits(inactive, NOW + timedelta(hours=1))
        output = StringIO()
        with patch("notifications.reminders.timezone.now", return_value=NOW):
            call_command("release_appointment_reminders", batch_size=1, stdout=output)
            self.assertEqual(output.getvalue().strip(), "Appointment reminders: candidates=2 released=4")
            self.assertEqual(release_due_batch(1), (2, 0))
            released = {str(item.pk) for item in ReminderDelivery.objects.filter(appointment__patient=self.patient)}
            self.assertEqual(len(released), 3)
            self.assertEqual({row["id"] for row in self.client.get(INBOX).json()["results"]}, released)
            self.assertFalse(ReminderDelivery.objects.filter(presented_at__isnull=False).exists())
            Appointment.objects.filter(pk=visits[0].pk).update(state=Appointment.State.CANCELLED)
            self.assertEqual(release_due_batch(1), (2, 0))
            self.assertEqual(len(self.client.get(INBOX).json()["results"]), 2)
        self.assertFalse(ReminderDelivery.objects.filter(appointment__patient__in=[disabled, inactive]).exists())

    def test_scheduled_pass_waits_for_quiet_hours_to_end(self):
        early = NOW.replace(hour=1)  # 06:00 in Tashkent.
        visit, = create_visits(self.patient, early + timedelta(hours=2))
        with patch("notifications.reminders.timezone.now", return_value=early):
            self.assertEqual(release_due_batch(10), (1, 0))
        with patch("notifications.reminders.timezone.now", return_value=early + timedelta(hours=1)):
            self.assertEqual(release_due_batch(10), (1, 1))
            item = ReminderDelivery.objects.get(appointment=visit)
            self.assertEqual(item.offset_hours, 2)
            self.assertEqual(item.scheduled_for, early + timedelta(hours=1))


@skipUnless(connection.vendor == "postgresql", "Requires PostgreSQL row locks.")
@override_settings(ROOT_URLCONF="appointments.test_urls")
class ParallelReminderDeliveryTests(SimpleTestCase):
    databases = {"default"}

    def test_tabs_share_the_same_three_reminder_ids(self):
        patient = User.objects.create_user(username="reminder-delivery-race")
        create_visits(patient, NOW + timedelta(hours=1), count=4)
        barrier = Barrier(2)

        def read():
            try:
                client = APIClient()
                client.force_authenticate(patient)
                barrier.wait(timeout=5)
                response = client.get(INBOX)
                return response.status_code, [row["id"] for row in response.json()["results"]]
            finally:
                connections.close_all()

        with patch("notifications.views.timezone.now", return_value=NOW), ThreadPoolExecutor(max_workers=2) as pool:
            first, second = pool.submit(read), pool.submit(read)
            status, ids = first.result(timeout=10)
            self.assertEqual(status, 200)
            self.assertEqual(len(ids), 3)
            self.assertEqual(second.result(timeout=10), (200, ids))
        self.assertEqual(ReminderDelivery.objects.filter(appointment__patient=patient).count(), 3)

    def test_schedule_and_open_inbox_share_the_same_budget(self):
        patient = User.objects.create_user(username="reminder-schedule-race")
        create_visits(patient, NOW + timedelta(hours=1), count=4)
        barrier = Barrier(2)

        def schedule():
            try:
                barrier.wait(timeout=5)
                return release_due_batch(100)
            finally:
                connections.close_all()

        with patch("notifications.reminders.timezone.now", return_value=NOW), ThreadPoolExecutor(max_workers=1) as pool:
            scheduled = pool.submit(schedule)
            self.client = APIClient()
            self.client.force_authenticate(patient)
            barrier.wait(timeout=5)
            response = self.client.get(INBOX)
            scheduled.result(timeout=10)
        self.assertEqual(response.status_code, 200)
        self.assertEqual({item["id"] for item in response.json()["results"]}, {
            str(item.pk) for item in ReminderDelivery.objects.filter(appointment__patient=patient)
        })
        self.assertEqual(ReminderDelivery.objects.filter(appointment__patient=patient).count(), 3)
