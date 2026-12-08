from datetime import timedelta
from uuid import uuid4

from django.contrib.auth.models import Group, User
from django.utils import timezone
from rest_framework.test import APITestCase

from access.models import AuditEvent
from health.models import Measurement


class HealthReportTests(APITestCase):
    def test_export_is_owner_only_date_filtered_audited_and_uncached(self):
        patient = User.objects.create_user(username="synthetic-report-patient")
        other = User.objects.create_user(username="synthetic-report-other")
        doctor = User.objects.create_user(username="synthetic-report-doctor")
        doctor.groups.add(Group.objects.create(name="doctor"))
        for owner, age, value in ((patient, 1, 65), (patient, 20, 71), (other, 1, 93)):
            Measurement.objects.create(
                owner=owner, client_id=uuid4(), type="weight", unit="kg", value=value,
                measured_at=timezone.now() - timedelta(days=age),
            )
        path = "/api/v1/reports/health/?period=7&type=weight"
        self.client.force_authenticate(patient)
        response = self.client.get(path, HTTP_ACCEPT="text/csv")
        self.assertEqual(response.status_code, 200)
        self.assertIn("no-store", response["Cache-Control"])
        self.assertTrue(response["Content-Type"].startswith("text/csv"))
        content = response.content.decode("utf-8-sig")
        self.assertIn("weight,kg,65.00", content)
        self.assertNotIn("weight,kg,71.00", content)
        self.assertNotIn("weight,kg,93.00", content)
        self.assertEqual(self.client.get(path + "&output=print").status_code, 400)
        self.assertEqual(AuditEvent.objects.filter(owner_id=patient.pk, action="export").count(), 1)
        self.assertEqual(self.client.get(path + "&patient_id=" + str(other.pk)).status_code, 400)
        self.client.force_authenticate(doctor)
        self.assertEqual(self.client.get(path).status_code, 403)
