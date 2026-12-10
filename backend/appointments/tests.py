from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone as utc
from io import StringIO
from threading import Barrier
from unittest import skipUnless
from unittest.mock import patch
from uuid import uuid4

from django.contrib.auth.models import Group, User
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import connection, connections
from django.test import SimpleTestCase, TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from access.models import AuditEvent

from .models import Appointment, Clinic, Doctor, RescheduleOffer, Slot
from .references import booking_reference


def fixture(namespace="booking"):
    patient = User.objects.create_user(username=f"synthetic-{namespace}-patient")
    other = User.objects.create_user(username=f"synthetic-{namespace}-other")
    clinic = Clinic.objects.create(
        name="Demo A", address="Demo address", district="yunusobod", verified=True, synthetic=True,
    )
    doctor = Doctor.objects.create(
        clinic=clinic, name="Synthetic Doctor", specialty="primary", license_verified=True, languages=["ru"],
    )
    first = timezone.now().replace(microsecond=0) + timedelta(days=1)
    slots = [Slot.objects.create(doctor=doctor, starts_at=first + timedelta(hours=i), price_uzs=85000) for i in range(4)]
    return patient, other, clinic, doctor, slots


def api_client(user):
    client = APIClient(REMOTE_ADDR="127.0.0.1")
    client.force_authenticate(user)
    return client


def hold(client, slot):
    return client.post(f"/api/v1/slots/{slot.pk}/hold/", {}, format="json")


def confirm(client, hold_id, key):
    return client.post(
        "/api/v1/appointments/", {"hold_id": hold_id}, format="json", HTTP_IDEMPOTENCY_KEY=key,
    )


def clinic_staff(clinic, namespace):
    staff = User.objects.create_user(username=f"synthetic-{namespace}-clinic-staff")
    staff.groups.add(Group.objects.get_or_create(name="clinic")[0])
    clinic.staff.add(staff)
    return staff


def appointment_offers(appointment_id):
    return f"/api/v1/appointments/{appointment_id}/reschedule-offers/"


def propose(client, appointment_id, slot, key):
    return client.post(appointment_offers(appointment_id), {"slot_id": slot.pk}, format="json", HTTP_IDEMPOTENCY_KEY=key)


@override_settings(ROOT_URLCONF="appointments.test_urls")
class BookingTests(TestCase):
    def setUp(self):
        self.patient, self.other, self.clinic, self.doctor, self.slots = fixture()
        self.client = api_client(self.patient)
        self.other_client = api_client(self.other)

    def test_catalog_verification_filters_and_availability(self):
        Doctor.objects.create(clinic=self.clinic, name="Unverified", specialty="primary")
        found = self.client.get("/api/v1/doctors?language=ru&district=yunusobod")
        self.assertEqual([doctor["id"] for doctor in found.json()["results"]], [self.doctor.pk])
        self.assertEqual(self.client.get("/api/v1/doctors?language=uz-Latn").json()["results"], [])
        held = hold(self.client, self.slots[1])
        self.assertEqual(held.status_code, 201)
        times = self.other_client.get(f"/api/v1/doctors/{self.doctor.pk}/slots/").json()["results"]
        self.assertNotIn(self.slots[1].pk, [item["id"] for item in times])
        self.clinic.verified = False
        self.clinic.save()
        self.assertEqual(self.client.get("/api/v1/doctors").json()["results"], [])
        self.assertEqual(hold(self.client, self.slots[2]).status_code, 404)
        self.assertEqual(confirm(self.client, held.json()["id"], "hide").status_code, 404)

    def test_hold_expires_and_losing_patient_gets_three_available_times(self):
        first = hold(self.client, self.slots[0])
        self.assertEqual(first.status_code, 201)
        response = first.json()
        self.assertEqual(response["state"], "held")
        self.assertGreater(timezone.datetime.fromisoformat(response["hold_until"])
                           - timezone.datetime.fromisoformat(response["server_now"]), timedelta(seconds=590))
        self.assertEqual(hold(self.client, self.slots[0]).json()["id"], response["id"])
        conflict = hold(self.other_client, self.slots[0])
        self.assertEqual(conflict.status_code, 409)
        self.assertEqual(conflict["Content-Type"], "application/problem+json")
        self.assertEqual([item["id"] for item in conflict.json()["alternatives"]], [slot.pk for slot in self.slots[1:]])
        Appointment.objects.filter(pk=response["id"]).update(hold_until=timezone.now() - timedelta(seconds=1))
        self.assertEqual(confirm(self.client, response["id"], "expired").json()["code"], "hold_unavailable")
        self.assertEqual(hold(self.other_client, self.slots[0]).status_code, 201)
        self.assertEqual(Appointment.objects.get(pk=response["id"]).state, "expired")

    def test_confirm_replay_ownership_reschedule_and_cancel(self):
        hold_id = hold(self.client, self.slots[0]).json()["id"]
        url = f"/api/v1/appointments/{hold_id}/"
        self.assertEqual(confirm(self.client, hold_id, "").status_code, 400)
        self.assertEqual(confirm(self.other_client, hold_id, "r1").status_code, 404)
        self.assertEqual(self.other_client.patch(url, {"action": "cancel"}, format="json").status_code, 404)
        self.assertEqual(confirm(self.client, hold_id, "r1").status_code, 201)
        self.assertEqual(confirm(self.client, hold_id, "r1").status_code, 200)
        self.assertEqual(
            AuditEvent.objects.filter(owner_id=self.patient.pk, action="booking_confirmed").count(), 1,
        )
        target_hold = hold(self.client, self.slots[2]).json()["id"]
        self.assertEqual(confirm(self.client, target_hold, "r1").json()["code"], "idempotency_key_reused")
        move = {"action": "reschedule", "slot_id": self.slots[1].pk}
        replacement = self.client.patch(url, move, format="json")
        self.assertEqual(replacement.status_code, 200)
        new_id = replacement.json()["id"]
        self.assertEqual(self.client.patch(url, move, format="json").json()["id"], new_id)
        self.assertEqual(hold(self.other_client, self.slots[0]).status_code, 201)
        cancel = self.client.patch(f"/api/v1/appointments/{new_id}/", {"action": "cancel"}, format="json")
        self.assertEqual(cancel.json()["state"], "cancelled")
        self.assertEqual(hold(self.other_client, self.slots[1]).status_code, 201)

    def test_clinic_membership_and_transition_guards(self):
        staff = User.objects.create_user(username="synthetic-clinic-staff")
        staff.groups.add(Group.objects.create(name="clinic"))
        staff_client = api_client(staff)
        self.assertEqual(staff_client.get("/api/v1/clinic/slots/").json()["doctors"], [])
        self.assertEqual(self.client.get("/api/v1/clinic/slots/").status_code, 403)
        self.clinic.staff.add(staff)
        new_slot = {"doctor_id": self.doctor.pk, "price_uzs": 0,
                    "starts_at": (self.slots[3].starts_at + timedelta(hours=1)).isoformat()}
        self.assertEqual(staff_client.post("/api/v1/clinic/slots/", new_slot, format="json").status_code, 201)
        self.assertEqual(staff_client.post("/api/v1/clinic/slots/", new_slot, format="json").status_code, 200)
        hold_id = hold(self.client, self.slots[0]).json()["id"]
        self.assertEqual(staff_client.get("/api/v1/clinic/appointments/").json()["results"], [])
        self.assertEqual(confirm(self.client, hold_id, "staff").status_code, 201)
        url = f"/api/v1/appointments/{hold_id}/"
        self.assertEqual(self.client.patch(url, {"action": "complete"}, format="json").status_code, 403)
        self.assertEqual(staff_client.patch(url, {"action": "complete"}, format="json").status_code, 409)
        self.assertEqual(staff_client.patch(url, {"action": "arrive"}, format="json").json()["state"], "arrived")
        result = staff_client.patch(url, {"action": "complete"}, format="json")
        self.assertEqual(result.json()["state"], "completed")
        self.assertNotIn("patient_id", result.json())

    def test_clinic_can_close_and_reopen_a_free_slot_without_deleting_history(self):
        staff = clinic_staff(self.clinic, "slot-state")
        staff_client = api_client(staff)
        outsider = clinic_staff(Clinic.objects.create(name="Other clinic"), "slot-state-foreign")
        slot = self.slots[0]
        path = f"/api/v1/clinic/slots/{slot.pk}/"
        close = {"is_open": False}
        self.assertEqual(self.client.patch(path, close, format="json").status_code, 403)
        self.assertEqual(api_client(outsider).patch(path, close, format="json").status_code, 404)

        hold_id = hold(self.client, slot).json()["id"]
        self.assertEqual(staff_client.patch(path, close, format="json").json()["code"], "slot_in_use")
        self.assertEqual(confirm(self.client, hold_id, "confirmed-slot-state").status_code, 201)
        self.assertEqual(staff_client.patch(path, close, format="json").json()["code"], "slot_in_use")
        self.assertEqual(self.client.patch(f"/api/v1/appointments/{hold_id}/",
                                           {"action": "cancel"}, format="json").status_code, 200)
        for _ in range(2):
            closed = staff_client.patch(path, close, format="json")
            self.assertEqual(closed.status_code, 200)
            self.assertFalse(closed.json()["is_open"])
        self.assertTrue(Appointment.objects.filter(pk=hold_id, state=Appointment.State.CANCELLED).exists())
        catalogue = f"/api/v1/doctors/{self.doctor.pk}/slots/"
        self.assertNotIn(slot.pk, [item["id"] for item in self.client.get(catalogue).json()["results"]])
        self.assertEqual(hold(self.client, slot).status_code, 404)
        self.assertTrue(staff_client.patch(path, {"is_open": True}, format="json").json()["is_open"])
        self.assertIn(slot.pk, [item["id"] for item in self.client.get(catalogue).json()["results"]])
        changes = AuditEvent.objects.filter(actor_id=staff.pk, object_type="booking_slot", object_id=str(slot.pk))
        self.assertCountEqual(changes.values_list("action", flat=True), ["slot_closed", "slot_opened"])

    def test_clinic_schedule_filters_by_tashkent_day_and_stays_in_clinic_scope(self):
        staff = api_client(clinic_staff(self.clinic, "schedule-day"))
        first = datetime(2026, 12, 4, 19, tzinfo=utc.utc)  # December 5 at 00:00 in Tashkent.
        offsets = [-1, 0, 1439, 1440]
        slots = [Slot.objects.create(
            doctor=self.doctor, starts_at=first + timedelta(minutes=minutes), price_uzs=85000,
        ) for minutes in offsets]
        outsider = Clinic.objects.create(name="Another clinic", verified=True)
        foreign_doctor = Doctor.objects.create(clinic=outsider, name="Foreign doctor", license_verified=True)
        foreign_slot = Slot.objects.create(doctor=foreign_doctor, starts_at=first + timedelta(minutes=1), price_uzs=0)
        visits = [Appointment.objects.create(
            patient=self.patient, slot=slot, state=Appointment.State.CONFIRMED,
            starts_at=slot.starts_at, price_uzs=slot.price_uzs, hold_until=first - timedelta(days=2),
        ) for slot in [*slots, foreign_slot]]
        with patch("appointments.views.timezone.now", return_value=first - timedelta(days=1)):
            selected = "?date=2026-12-05"
            visible_slots = staff.get("/api/v1/clinic/slots/" + selected).json()["results"]
            self.assertEqual([item["id"] for item in visible_slots], [slots[1].pk, slots[2].pk])
            visible_visits = staff.get("/api/v1/clinic/appointments/" + selected).json()["results"]
            self.assertEqual([item["id"] for item in visible_visits], [str(visits[1].pk), str(visits[2].pk)])
        for endpoint in ("/api/v1/clinic/slots/", "/api/v1/clinic/appointments/"):
            self.assertEqual(self.client.get(endpoint + selected).status_code, 403)
            self.assertEqual(staff.get(endpoint + "?date=2026-02-30").status_code, 400)
            self.assertEqual(staff.get(endpoint + "?page=1&page=2").status_code, 400)
            self.assertEqual(staff.get(endpoint + "?page=0").status_code, 400)

    def test_cancellation_records_reason_and_role_without_rewriting_a_retry(self):
        staff = api_client(clinic_staff(self.clinic, "cancellation"))
        outsider = api_client(clinic_staff(Clinic.objects.create(name="Other cancellation clinic"), "cancel-other"))
        held = hold(self.client, self.slots[0]).json()["id"]
        self.assertEqual(confirm(self.client, held, "cancellation-test").status_code, 201)
        path = f"/api/v1/appointments/{held}/"
        cancellation = {"action": "cancel", "cancellation_reason": "service_unavailable"}
        self.assertEqual(outsider.patch(path, cancellation, format="json").status_code, 404)
        self.assertEqual(staff.patch(path, {"action": "arrive", "cancellation_reason": "other"},
                                     format="json").status_code, 400)
        self.assertEqual(staff.patch(path, {"action": "cancel", "cancellation_reason": "Medical details"},
                                     format="json").status_code, 400)
        cancelled = staff.patch(path, cancellation, format="json")
        self.assertEqual(cancelled.status_code, 200)
        self.assertEqual(cancelled.json()["cancelled_by"], "clinic")
        self.assertEqual(cancelled.json()["cancellation_reason"], "service_unavailable")
        replay = self.client.patch(path, {"action": "cancel", "cancellation_reason": "no_longer_needed"}, format="json")
        self.assertEqual(replay.json()["cancelled_by"], "clinic")
        self.assertEqual(replay.json()["cancellation_reason"], "service_unavailable")
        own, = self.client.get("/api/v1/appointments/").json()["results"]
        self.assertEqual(own["cancellation_reason"], "service_unavailable")
        cancelled_events = AuditEvent.objects.filter(object_id=held, action="booking_cancelled")
        self.assertEqual(cancelled_events.count(), 1)

        legacy = hold(self.client, self.slots[0]).json()["id"]
        self.assertEqual(confirm(self.client, legacy, "legacy-cancel-test").status_code, 201)
        result = self.client.patch(f"/api/v1/appointments/{legacy}/", {"action": "cancel"}, format="json")
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.json()["cancellation_reason"], "")
        self.assertEqual(result.json()["cancelled_by"], "patient")

    def test_clinic_schedule_pages_include_rows_after_the_first_hundred(self):
        staff = api_client(clinic_staff(self.clinic, "schedule-pages"))
        first = datetime(2026, 12, 5, 3, tzinfo=utc.utc)
        slots = Slot.objects.bulk_create([
            Slot(doctor=self.doctor, starts_at=first + timedelta(minutes=index), price_uzs=85000)
            for index in range(103)
        ])
        visits = Appointment.objects.bulk_create([
            Appointment(patient=self.patient, slot=slot, state=Appointment.State.CONFIRMED,
                        starts_at=slot.starts_at, price_uzs=slot.price_uzs, hold_until=first - timedelta(days=2))
            for slot in slots
        ])
        with patch("appointments.views.timezone.now", return_value=first - timedelta(days=1)):
            for endpoint, ids in (
                ("/api/v1/clinic/slots/", [slot.pk for slot in slots]),
                ("/api/v1/clinic/appointments/", [str(visit.pk) for visit in visits]),
            ):
                first_page = staff.get(endpoint + "?date=2026-12-05").json()
                self.assertEqual((first_page["page"], first_page["total_pages"]), (1, 2))
                second_page = staff.get(endpoint + "?date=2026-12-05&page=2").json()
                self.assertEqual((second_page["page"], second_page["total_pages"]), (2, 2))
                self.assertEqual([row["id"] for row in first_page["results"] + second_page["results"]], ids)
                self.assertEqual(staff.get(endpoint + "?date=2026-12-05&page=3").json()["page"], 2)

    def test_clinic_staff_command_grants_and_revokes_operational_access(self):
        group = Group.objects.create(name="clinic")
        member = User.objects.create_user(username="synthetic-schedule-member")
        member.groups.add(group)
        staff = api_client(member)
        output = StringIO()
        inbox = "/api/v1/clinic/slots/"
        self.assertEqual(staff.get(inbox).json()["results"], [])
        other_clinic = Clinic.objects.create(name="Foreign schedule", verified=True)
        other_doctor = Doctor.objects.create(clinic=other_clinic, name="Foreign doctor", license_verified=True)
        foreign = Slot.objects.create(doctor=other_doctor, starts_at=self.slots[0].starts_at, price_uzs=0)
        grant = ("clinic_staff", "grant", str(self.clinic.pk), member.username)

        for _ in range(2):
            call_command(*grant, stdout=output)
        own = staff.get(inbox).json()["results"]
        self.assertEqual([slot["id"] for slot in own], [slot.pk for slot in self.slots])
        self.assertEqual(staff.patch(f"{inbox}{foreign.pk}/", {"is_open": False}, format="json").status_code, 404)
        created = staff.post(inbox, {
            "doctor_id": self.doctor.pk, "starts_at": (self.slots[-1].starts_at + timedelta(hours=1)).isoformat(),
            "price_uzs": 31000,
        }, format="json")
        self.assertEqual(created.status_code, 201)
        visible = self.client.get(f"/api/v1/doctors/{self.doctor.pk}/slots/").json()["results"]
        self.assertIn(created.json()["id"], [slot["id"] for slot in visible])

        output = StringIO()
        call_command("clinic_staff", "list", "--username", member.username, stdout=output)
        self.assertEqual(output.getvalue().strip(), f"{self.clinic.pk}\t{self.clinic.name}")
        for _ in range(2):
            call_command("clinic_staff", "revoke", str(self.clinic.pk), member.username, stdout=StringIO())
        self.assertEqual(staff.get(inbox).json()["results"], [])
        self.assertEqual(staff.patch(f"{inbox}{self.slots[0].pk}/", {"is_open": False}, format="json").status_code, 404)
        history = AuditEvent.objects.filter(
            actor_id=0, owner_id=member.pk, object_type="clinic_staff", object_id=str(self.clinic.pk),
        )
        self.assertCountEqual(history.values_list("action", flat=True), ["grant", "revoke"])

    def test_clinic_staff_command_rejects_patient_and_can_remove_old_membership(self):
        with self.assertRaisesMessage(CommandError, "only the clinic role"):
            call_command("clinic_staff", "grant", str(self.clinic.pk), self.patient.username)
        self.assertFalse(self.clinic.staff.exists())
        self.clinic.staff.add(self.patient)
        call_command("clinic_staff", "revoke", str(self.clinic.pk), self.patient.username, stdout=StringIO())
        self.assertFalse(self.clinic.staff.exists())

    def test_reception_lookup_resolves_own_confirmed_booking_and_hides_foreign_ones(self):
        path = "/api/v1/clinic/appointments/lookup/"
        staff = api_client(clinic_staff(self.clinic, "lookup"))
        outsider_clinic = Clinic.objects.create(name="Another clinic", verified=True)
        outsider = api_client(clinic_staff(outsider_clinic, "lookup-other"))
        held = hold(self.client, self.slots[0]).json()
        self.assertIsNone(held["booking_reference"])
        reference = booking_reference(Appointment.objects.get(pk=held["id"]).pk)
        self.assertEqual(staff.post(path, {"reference": reference}, format="json").json(), {"results": []})

        confirmed = confirm(self.client, held["id"], "check-in-reference").json()
        self.assertEqual(confirmed["booking_reference"], reference)
        self.assertEqual(confirm(self.client, held["id"], "check-in-reference").json()["booking_reference"], reference)
        data = {"reference": reference.lower().replace("-", " ")}
        found, = staff.post(path, data, format="json").json()["results"]
        self.assertEqual(found["id"], held["id"])
        self.assertEqual(found["booking_reference"], reference)
        self.assertNotIn("patient_id", found)
        self.assertEqual(outsider.post(path, data, format="json").json(), {"results": []})
        unrecognized = {"reference": booking_reference(uuid4())}
        self.assertEqual(staff.post(path, unrecognized, format="json").json(), {"results": []})
        self.assertEqual(self.client.post(path, data, format="json").status_code, 403)
        self.assertEqual(staff.post(path, {"reference": "mistyped"}, format="json").status_code, 400)
        self.assertEqual(staff.post(path, {"reference": reference[:-1] + "B"}, format="json").status_code, 400)

        updated = staff.patch(f"/api/v1/appointments/{held['id']}/", {"action": "arrive"}, format="json")
        self.assertEqual(updated.json()["state"], "arrived")
        after, = staff.post(path, data, format="json").json()["results"]
        self.assertEqual(after["state"], "arrived")
        self.assertEqual(after["booking_reference"], reference)

    def test_catalog_moderation_is_separate_and_audited(self):
        moderator = User.objects.create_user(username="synthetic-catalog-moderator")
        moderator.groups.add(Group.objects.create(name="catalog-admin"))
        mod_client = api_client(moderator)
        path = f"/api/v1/admin/catalog/doctors/{self.doctor.pk}/"
        self.assertEqual(self.client.patch(path, {"verified": False}, format="json").status_code, 403)
        self.assertEqual(mod_client.get("/api/v1/admin/catalog/").status_code, 200)
        self.assertEqual(mod_client.patch(path, {"verified": False}, format="json").status_code, 200)
        self.assertEqual(self.client.get("/api/v1/doctors").json()["results"], [])
        self.assertEqual(mod_client.patch(path, {"verified": True}, format="json").status_code, 200)
        self.assertEqual(len(self.client.get("/api/v1/doctors").json()["results"]), 1)
        actions = AuditEvent.objects.filter(actor_id=moderator.pk, object_type="catalog_doctors").values_list("action", flat=True)
        self.assertCountEqual(actions, ["revoke", "approve"])


@override_settings(ROOT_URLCONF="appointments.test_urls")
class RescheduleOfferTests(TestCase):
    def setUp(self):
        patient, other, clinic, _, self.slots = fixture("offer")
        self.patient = api_client(patient)
        self.other = api_client(other)
        self.staff = api_client(clinic_staff(clinic, "offer"))
        self.original_id = hold(self.patient, self.slots[0]).json()["id"]
        self.assertEqual(confirm(self.patient, self.original_id, "original").status_code, 201)
        self.url = appointment_offers(self.original_id)

    def decide(self, client, offer, action):
        return client.patch(self.url + offer["id"] + "/", {"action": action}, format="json")

    def test_proposal_is_scoped_and_keeps_original_booking_until_patient_accepts(self):
        foreign_clinic = Clinic.objects.create(name="Demo B", district="mirobod", verified=True, synthetic=True)
        foreign_doctor = Doctor.objects.create(clinic=foreign_clinic, license_verified=True, specialty="primary")
        foreign_slot = Slot.objects.create(doctor=foreign_doctor, starts_at=self.slots[2].starts_at, price_uzs=0)
        outsider = api_client(clinic_staff(foreign_clinic, "foreign"))
        self.assertEqual(outsider.get(self.url).status_code, 404)
        self.assertEqual(self.patient.get(self.url).status_code, 403)
        self.assertEqual(propose(self.staff, self.original_id, foreign_slot, "foreign-key").status_code, 404)
        choices = self.staff.get(self.url).json()["results"]
        self.assertEqual([slot["id"] for slot in choices], [item.pk for item in self.slots[1:]])

        created = propose(self.staff, self.original_id, self.slots[1], "proposal-key")
        self.assertEqual(created.status_code, 201)
        offer = created.json()
        self.assertEqual(offer["state"], "pending")
        proposed_slot = f"/api/v1/clinic/slots/{self.slots[1].pk}/"
        self.assertEqual(self.staff.patch(proposed_slot, {"is_open": False}, format="json").json()["code"], "slot_in_use")
        replay = propose(self.staff, self.original_id, self.slots[1], "proposal-key")
        self.assertEqual(replay.status_code, 200)
        self.assertEqual(replay.json()["id"], offer["id"])
        misuse = propose(self.staff, self.original_id, self.slots[2], "proposal-key")
        self.assertEqual(misuse.json()["code"], "idempotency_key_reused")
        second = propose(self.staff, self.original_id, self.slots[2], "new-key")
        self.assertEqual(second.json()["code"], "offer_already_pending")
        own = self.patient.get("/api/v1/appointments/").json()["results"]
        self.assertEqual(own[0]["state"], "confirmed")
        self.assertEqual(own[0]["reschedule_offer"]["id"], offer["id"])
        self.assertEqual(self.decide(self.staff, offer, "accept").status_code, 403)
        self.assertEqual(self.decide(self.other, offer, "accept").status_code, 404)
        self.assertEqual(self.decide(self.patient, offer, "withdraw").status_code, 403)

        hold_id = hold(self.other, self.slots[1]).json()["id"]
        conflict = self.decide(self.patient, offer, "accept")
        self.assertEqual(conflict.status_code, 409)
        self.assertEqual(conflict.json()["code"], "slot_unavailable")
        self.assertEqual(Appointment.objects.get(pk=self.original_id).state, "confirmed")
        self.assertEqual(self.other.patch(f"/api/v1/appointments/{hold_id}/", {"action": "cancel"}, format="json").status_code, 200)

        accepted = self.decide(self.patient, offer, "accept")
        self.assertEqual(accepted.status_code, 200)
        replacement_id = accepted.json()["replacement_id"]
        self.assertEqual(accepted.json()["state"], "accepted")
        self.assertEqual(self.decide(self.patient, offer, "accept").json()["replacement_id"], replacement_id)
        self.assertEqual(Appointment.objects.get(pk=replacement_id).slot_id, self.slots[1].pk)
        self.assertEqual(Appointment.objects.get(pk=self.original_id).state, "rescheduled")
        self.assertEqual(AuditEvent.objects.filter(object_id=offer["id"], action="offer_accepted").count(), 1)
        self.assertEqual(hold(self.other, self.slots[0]).status_code, 201)

    def test_decline_withdraw_expiry_and_changed_terms_preserve_booking(self):
        first = propose(self.staff, self.original_id, self.slots[1], "offer-1").json()
        self.assertEqual(self.decide(self.patient, first, "decline").json()["state"], "declined")
        self.assertEqual(self.decide(self.patient, first, "accept").status_code, 409)
        second = propose(self.staff, self.original_id, self.slots[1], "offer-2").json()
        self.assertEqual(self.decide(self.staff, second, "withdraw").json()["state"], "withdrawn")
        third = propose(self.staff, self.original_id, self.slots[1], "offer-3").json()
        RescheduleOffer.objects.filter(pk=third["id"]).update(expires_at=timezone.now() - timedelta(seconds=1))
        self.assertEqual(self.decide(self.patient, third, "accept").status_code, 409)
        fourth = propose(self.staff, self.original_id, self.slots[2], "offer-4")
        self.assertEqual(fourth.status_code, 201)
        Slot.objects.filter(pk=self.slots[2].pk).update(price_uzs=120000)
        response = self.decide(self.patient, fourth.json(), "accept")
        self.assertEqual(response.json()["code"], "offer_terms_changed")
        self.assertEqual(Appointment.objects.get(pk=self.original_id).state, "confirmed")

    def test_clinic_cannot_probe_patient_schedule_at_other_clinics(self):
        foreign = Clinic.objects.create(name="Demo C", district="mirobod", verified=True, synthetic=True)
        doctor = Doctor.objects.create(clinic=foreign, license_verified=True, specialty="primary")
        target = self.slots[1]
        separate_slot = Slot.objects.create(doctor=doctor, starts_at=target.starts_at, price_uzs=0)
        separate = hold(self.patient, separate_slot)
        self.assertEqual(confirm(self.patient, separate.json()["id"], "separate").status_code, 201)
        choices = self.staff.get(self.url).json()["results"]
        self.assertIn(target.pk, [slot["id"] for slot in choices])
        offer = propose(self.staff, self.original_id, target, "clock-conflict")
        self.assertEqual(offer.status_code, 201)
        self.assertEqual(self.decide(self.patient, offer.json(), "accept").json()["code"], "slot_unavailable")
        self.assertEqual(Appointment.objects.get(pk=self.original_id).state, "confirmed")


@skipUnless(connection.vendor == "postgresql", "Requires PostgreSQL row locks.")
@override_settings(ROOT_URLCONF="appointments.test_urls")
class ConcurrentBookingTests(SimpleTestCase):
    # Committed fixtures are visible to both threads. The test database is dropped
    # at teardown because the append-only audit trigger intentionally prevents flush.
    databases = {"default"}

    def test_closing_slot_competes_atomically_with_new_hold(self):
        patient, _, clinic, _, slots = fixture("close-race")
        staff = clinic_staff(clinic, "close-race")
        slot = slots[0]
        barrier = Barrier(2)

        def request(action):
            try:
                barrier.wait(timeout=5)
                if action == "close":
                    return api_client(staff).patch(
                        f"/api/v1/clinic/slots/{slot.pk}/", {"is_open": False}, format="json",
                    ).status_code
                return hold(api_client(patient), slot).status_code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            result = tuple(pool.map(request, ["close", "hold"]))
        self.assertIn(result, [(200, 404), (409, 201)])
        slot.refresh_from_db()
        self.assertEqual(slot.is_open, result[1] == 201)
        self.assertEqual(Appointment.objects.filter(slot=slot, state=Appointment.State.HELD).exists(), slot.is_open)

    def test_parallel_patients_cannot_reserve_same_slot(self):
        patient, other, clinic, _, slots = fixture()
        barrier = Barrier(2)

        def request(job):
            actor, slot = job
            try:
                barrier.wait(timeout=5)
                return hold(api_client(actor), slot).status_code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            competing = list(pool.map(request, [(patient, slots[0]), (other, slots[0])]))
            self.assertEqual(sorted(competing), [201, 409])
            self.assertEqual(Appointment.objects.filter(slot=slots[0], state="held").count(), 1)

            second_doctor = Doctor.objects.create(clinic=clinic, specialty="primary", license_verified=True)
            same_time = Slot.objects.create(doctor=second_doctor, starts_at=slots[1].starts_at, price_uzs=0)
            competing_times = list(pool.map(request, [(patient, slots[1]), (patient, same_time)]))
            self.assertEqual(sorted(competing_times), [201, 409])
            self.assertEqual(Appointment.objects.filter(patient=patient, starts_at=same_time.starts_at).count(), 1)

    def test_offer_acceptance_and_competing_hold_preserve_slot_uniqueness(self):
        patient, other, clinic, _, slots = fixture("offer-race")
        client = api_client(patient)
        original_id = hold(client, slots[0]).json()["id"]
        self.assertEqual(confirm(client, original_id, "original").status_code, 201)
        staff_client = api_client(clinic_staff(clinic, "offer-race"))
        result = propose(staff_client, original_id, slots[1], "proposal")
        self.assertEqual(result.status_code, 201)
        decision_path = appointment_offers(original_id) + result.json()["id"] + "/"
        barrier = Barrier(2)

        def request(name):
            try:
                barrier.wait(timeout=5)
                if name == "accept":
                    return api_client(patient).patch(decision_path, {"action": "accept"}, format="json").status_code
                return hold(api_client(other), slots[1]).status_code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            accepted, held = pool.map(request, ["accept", "hold"])
        self.assertIn((accepted, held), [(200, 409), (409, 201)])
        self.assertEqual(Appointment.objects.filter(slot=slots[1], state__in=["confirmed", "held"]).count(), 1)
        original = Appointment.objects.get(pk=original_id)
        self.assertEqual(original.state, "rescheduled" if accepted == 200 else "confirmed")
