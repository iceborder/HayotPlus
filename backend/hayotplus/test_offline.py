from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.test import Client, TestCase, override_settings

from .offline import offline_account_stamp


@override_settings(ROOT_URLCONF="appointments.test_urls")
class OfflineAppointmentsTests(TestCase):
    def setUp(self):
        self.browser = Client(REMOTE_ADDR="127.0.0.1")
        self.patient = get_user_model().objects.create_user(username="offline-patient")

    def test_offline_stamp_is_issued_only_to_patient(self):
        self.assertNotIn("offline_account", self.browser.get("/").json())
        self.browser.force_login(self.patient)
        self.assertEqual(self.browser.get("/").json()["offline_account"], offline_account_stamp(self.patient))
        self.patient.groups.add(Group.objects.create(name="clinic"))
        self.assertNotIn("offline_account", self.browser.get("/").json())

    def test_an_old_tab_cannot_snapshot_another_patients_appointments(self):
        other = get_user_model().objects.create_user(username="offline-other")
        self.browser.force_login(other)
        url = "/api/v1/appointments/"
        header = "HTTP_X_HAYOTPLUS_OFFLINE_ACCOUNT"
        mismatch = self.browser.get(url, **{header: offline_account_stamp(self.patient)})
        self.assertEqual(mismatch.status_code, 403)
        self.assertNotIn("results", mismatch.json())
        self.assertEqual(self.browser.get(url, **{header: offline_account_stamp(other)}).json(), {"results": []})
        self.assertEqual(self.browser.get(url).json(), {"results": []})
