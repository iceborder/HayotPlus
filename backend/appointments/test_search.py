from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from django.test import TestCase, override_settings

from .models import Appointment, Clinic, DistrictReference, Doctor, Slot
from .tests import api_client, fixture


@override_settings(ROOT_URLCONF="appointments.test_urls")
class CatalogSearchTests(TestCase):
    def setUp(self):
        patient, self.other, self.clinic, self.doctor, _ = fixture("catalog")
        self.client = api_client(patient)
        self.now = datetime(2026, 11, 23, 12, tzinfo=timezone.utc)
        clock = patch("appointments.views.timezone.now", return_value=self.now)
        clock.start()
        self.addCleanup(clock.stop)
        self.doctor_slots = f"/api/v1/doctors/{self.doctor.pk}/slots/"

    def test_date_time_and_price_apply_to_the_same_available_slot_in_tashkent(self):
        # 01:00 and 02:30 on November 24 in Tashkent, still November 23 UTC.
        affordable = Slot.objects.create(doctor=self.doctor, starts_at=self.now + timedelta(hours=8), price_uzs=30000)
        Slot.objects.create(doctor=self.doctor, starts_at=self.now + timedelta(hours=9, minutes=30), price_uzs=50000)
        previous_local_day = Slot.objects.create(doctor=self.doctor, starts_at=self.now + timedelta(hours=6), price_uzs=10000)
        no_same_slot = {"date": "2026-11-24", "time_from": "02:00", "max_price_uzs": 30000}
        self.assertEqual(self.client.get("/api/v1/doctors", no_same_slot).json()["results"], [])
        filters = {"date": "2026-11-24", "time_from": "01:00", "time_before": "02:30", "max_price_uzs": 30000}
        catalog = self.client.get("/api/v1/doctors", {**filters, "district": self.clinic.district, "language": "ru"})
        self.assertEqual([item["id"] for item in catalog.json()["results"]], [self.doctor.pk])
        slots = self.client.get(self.doctor_slots, filters).json()["results"]
        self.assertEqual([item["id"] for item in slots], [affordable.pk])
        off_date = self.client.get(self.doctor_slots, {"date": "2026-11-23", "max_price_uzs": 10000})
        self.assertEqual([item["id"] for item in off_date.json()["results"]], [previous_local_day.pk])
        Appointment.objects.create(
            patient=self.other, slot=affordable, starts_at=affordable.starts_at,
            price_uzs=affordable.price_uzs, state="held", hold_until=self.now + timedelta(minutes=5),
        )
        self.assertEqual(self.client.get(self.doctor_slots, filters).json()["results"], [])
        self.assertEqual(self.client.get("/api/v1/doctors", filters).json()["results"], [])

    def test_distance_filters_and_orders_using_a_public_reference_point(self):
        self.clinic.latitude = "41.330000"
        self.clinic.longitude = "69.280000"
        self.clinic.save()
        DistrictReference.objects.create(
            district="yunusobod", latitude="41.330000", longitude="69.280000",
            source="Synthetic reference", synthetic=True,
        )
        far = Clinic.objects.create(name="Far demo", district="chilonzor", verified=True, synthetic=True,
                                    latitude="41.380000", longitude="69.280000")
        far_doctor = Doctor.objects.create(clinic=far, name="A. Far", specialty="primary", license_verified=True)
        unknown = Clinic.objects.create(name="Unknown demo", district="chilonzor", verified=True, synthetic=True)
        unknown_doctor = Doctor.objects.create(clinic=unknown, name="B. Unknown", specialty="primary", license_verified=True)
        other_mode = Clinic.objects.create(name="Other mode clinic", district="mirobod", verified=True, synthetic=False,
                                          latitude="41.330000", longitude="69.280000")
        Doctor.objects.create(clinic=other_mode, name="C. Other mode", specialty="primary", license_verified=True)
        response = self.client.get("/api/v1/doctors", {"from_district": "yunusobod"})
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["distance_origin"], {"district": "yunusobod", "source": "Synthetic reference", "synthetic": True})
        self.assertEqual([item["id"] for item in data["results"]][:3], [self.doctor.pk, far_doctor.pk, unknown_doctor.pk])
        self.assertEqual([item["distance_km"] for item in data["results"]], [0, 5.6, None, None])
        self.assertNotIn("latitude", data["distance_origin"])
        near = self.client.get("/api/v1/doctors", {"from_district": "yunusobod", "max_distance_km": 5})
        self.assertEqual([item["id"] for item in near.json()["results"]], [self.doctor.pk])

    def test_rejects_malformed_search_and_exact_patient_coordinates(self):
        base = "/api/v1/doctors"
        for query in ("date=2026-11-31", "time_from=11%3A00", "time_from=11%3A00&time_before=10%3A00&date=2026-11-24",
                      "max_price_uzs=-1", "max_price_uzs=1&max_price_uzs=2", "max_distance_km=5", "from_district=mirobod",
                      "lat=41.33&lon=69.25"):
            with self.subTest(query=query):
                self.assertEqual(self.client.get(base + "?" + query).status_code, 400)
        self.assertEqual(self.client.get(base, {"date": "9999-12-31"}).json()["results"], [])
