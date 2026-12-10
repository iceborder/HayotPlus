"""Synthetic application probes for the disposable PostgreSQL recovery exercise."""

import argparse
from datetime import timedelta
from pathlib import Path
import os
import sys
import tempfile
from uuid import UUID


ROOT = Path(__file__).resolve().parents[1]
MEASUREMENT_KEY = UUID("f7703a7a-1337-47b3-baf0-ed824b4c1201")
AFTER_KEY = UUID("f7703a7a-1337-47b3-baf0-ed824b4c1202")
SYMPTOM_KEY = UUID("f7703a7a-1337-47b3-baf0-ed824b4c1203")


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def run(phase, data):
    data = data.resolve()
    require(data.name in {"data", "restored"} and data.parent.name.startswith("hayotplus-pg-check-")
            and data.parent.parent == Path(tempfile.gettempdir()).resolve(), "Expected a disposable cluster path.")
    require(os.environ.get("PGHOST") == "127.0.0.1" and os.environ.get("PGUSER") == "hayotplus_verifier"
            and os.environ.get("HAYOTPLUS_DB") == "postgres", "Expected the disposable loopback connection.")

    sys.path.insert(0, str(ROOT / "backend"))
    os.environ["DJANGO_SETTINGS_MODULE"] = "hayotplus.settings"
    import django

    django.setup()
    from django.contrib.auth import get_user_model
    from django.contrib.auth.models import Group
    from django.db import DatabaseError, connection, transaction
    from django.test import override_settings
    from django.utils import timezone
    from rest_framework.test import APIClient

    from access.models import AuditEvent, ConsentGrant, MEASUREMENTS_READ
    from access.services import grant_access, revoke_access
    from appointments.models import Appointment, Clinic, Doctor, Slot
    from health.models import Measurement
    from journal.models import Symptom

    with connection.cursor() as cursor:
        cursor.execute("SHOW data_directory")
        require(Path(cursor.fetchone()[0]).resolve() == data, "Refusing to touch an unexpected cluster.")

    users = get_user_model().objects
    if phase == "baseline":
        patient = users.create_user(username="synthetic-recovery-patient")
        doctor = users.create_user(username="synthetic-recovery-doctor")
        users.create_user(username="synthetic-recovery-other")
        doctor.groups.add(Group.objects.create(name="doctor"))
        grant_access(patient, doctor.pk, MEASUREMENTS_READ, timezone.now() + timedelta(days=1))
        return

    patient = users.get(username="synthetic-recovery-patient")
    doctor = users.get(username="synthetic-recovery-doctor")
    grant = ConsentGrant.objects.get(owner=patient, grantee=doctor)
    client = APIClient(REMOTE_ADDR="127.0.0.1", HTTP_HOST="localhost")
    client.force_authenticate(patient)

    if phase == "after_target":
        measurement = {"client_id": str(AFTER_KEY), "type": "pulse", "unit": "bpm", "value": "75",
                       "measured_at": timezone.now().isoformat()}
        require(client.post("/api/v1/health/measurements/", measurement, format="json").status_code == 201,
                "The source did not write the post-target measurement.")
        require(Measurement.objects.filter(owner=patient, client_id=AFTER_KEY).exists(), "Missing post-target evidence.")
        return

    if phase == "before_target":
        instant = timezone.now().isoformat()
        measurement = {"client_id": str(MEASUREMENT_KEY), "type": "pulse", "unit": "bpm", "value": "72",
                       "measured_at": instant}
        symptom = {"client_id": str(SYMPTOM_KEY), "kind": "cough", "severity": 2,
                   "occurred_at": instant, "note": "Synthetic recovery probe"}
        require(client.post("/api/v1/health/measurements/", measurement, format="json").status_code == 201,
                "The source did not write the measurement.")
        require(client.post("/api/v1/health/symptoms/", symptom, format="json").status_code == 201,
                "The source did not write the symptom.")
        clinic = Clinic.objects.create(name="Synthetic recovery clinic", address="Synthetic address",
                                       district="yunusobod", verified=True, synthetic=True)
        provider = Doctor.objects.create(clinic=clinic, name="Synthetic physician", specialty="primary",
                                         license_verified=True, languages=["ru"])
        starts_at = timezone.now().replace(microsecond=0) + timedelta(days=1)
        slot = Slot.objects.create(doctor=provider, starts_at=starts_at, price_uzs=85000)
        with override_settings(ROOT_URLCONF="appointments.test_urls"):
            hold = client.post(f"/api/v1/slots/{slot.pk}/hold/", {}, format="json")
            require(hold.status_code == 201, "The source did not hold the booking.")
            booked = client.post("/api/v1/appointments/", {"hold_id": hold.json()["id"]},
                                 format="json", HTTP_IDEMPOTENCY_KEY="synthetic-recovery-booking")
            require(booked.status_code == 201, "The source did not confirm the booking.")
        revoke_access(patient, grant.pk)
        return

    with connection.cursor() as cursor:
        cursor.execute("SELECT pg_is_in_recovery()")
        require(cursor.fetchone() == (False,), "Recovery has not reached and promoted the named point.")
    reading = Measurement.objects.get(owner=patient, client_id=MEASUREMENT_KEY)
    require(reading.value == 72 and reading.unit == "bpm", "Recovered measurement changed.")
    require(not Measurement.objects.filter(client_id=AFTER_KEY).exists(), "Recovery passed the named point.")
    require(Symptom.objects.get(owner=patient, client_id=SYMPTOM_KEY).severity == 2, "Recovered symptom changed.")
    require(Appointment.objects.get(patient=patient).state == Appointment.State.CONFIRMED, "Booking did not survive.")
    require(grant.revoked_at is not None and not grant.current, "Consent revocation did not survive.")
    revoke = AuditEvent.objects.get(consent=grant, action="revoke")
    try:
        with transaction.atomic():
            AuditEvent.objects.filter(pk=revoke.pk).update(action="tampered")
    except DatabaseError as error:
        require(getattr(error.__cause__, "sqlstate", None) == "P0001", "Unexpected error from the audit trigger.")
    else:
        raise RuntimeError("Restored audit was writable.")

    replay = {"client_id": str(MEASUREMENT_KEY), "type": "pulse", "unit": "bpm", "value": "72",
              "measured_at": reading.measured_at.isoformat()}
    replayed = client.post("/api/v1/health/measurements/", replay, format="json")
    require(replayed.status_code == 200 and replayed.json()["id"] == str(reading.pk), "Idempotent replay changed.")
    require(client.get("/api/v1/health/trends/").status_code == 200, "Owner lost access to restored history.")
    client.force_authenticate(doctor)
    require(client.get(f"/api/v1/health/trends/?patient_id={patient.pk}").status_code == 403,
            "A revoked doctor regained access to restored history.")
    client.force_authenticate(users.get(username="synthetic-recovery-other"))
    require(client.get(f"/api/v1/health/trends/?patient_id={patient.pk}").status_code == 404,
            "A different patient regained access to restored history.")
    print("Recovered measurement, symptom and confirmed booking. Verified replay, revoked access and immutable audit.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("phase", choices=("baseline", "before_target", "after_target", "verify"))
    parser.add_argument("data", type=Path)
    args = parser.parse_args()
    run(args.phase, args.data)
