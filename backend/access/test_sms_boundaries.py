from unittest.mock import patch

from django.core.exceptions import ImproperlyConfigured
from django.test import SimpleTestCase, override_settings

from access.sms import FakeSmsAdapter, _ExpiringOutbox, get_sms_adapter


class FakeSmsBoundaryTests(SimpleTestCase):
    def setUp(self):
        FakeSmsAdapter.outbox.clear()
        self.addCleanup(FakeSmsAdapter.outbox.clear)

    def test_capacity_expiry_and_clear(self):
        adapter = FakeSmsAdapter()
        with patch("access.sms.monotonic", return_value=0):
            for number in range(_ExpiringOutbox.MAX_MESSAGES + 3):
                adapter.send_otp(phone="synthetic", code=str(number))
            self.assertEqual(len(adapter.outbox), _ExpiringOutbox.MAX_MESSAGES)
            self.assertEqual(adapter.outbox[0].code, "3")
        with patch("access.sms.monotonic", return_value=_ExpiringOutbox.LIFETIME_SECONDS):
            self.assertEqual(len(adapter.outbox), 0)
            with self.assertRaises(IndexError):
                _ = adapter.outbox[-1]
        adapter.send_otp(phone="synthetic", code="123456")
        adapter.outbox.clear()
        self.assertEqual(len(adapter.outbox), 0)

    @override_settings(HAYOTPLUS_PRODUCTION=True, HAYOTPLUS_SMS_BACKEND="fake")
    def test_production_forbids_fake_even_if_adapter_is_created_directly(self):
        with self.assertRaises(ImproperlyConfigured):
            get_sms_adapter()
        with self.assertRaises(ImproperlyConfigured):
            FakeSmsAdapter().send_otp(phone="synthetic", code="123456")
        self.assertEqual(len(FakeSmsAdapter.outbox), 0)
