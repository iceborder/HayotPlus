from dataclasses import dataclass

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured


@dataclass(frozen=True)
class FakeSmsMessage:
    phone: str
    code: str


class FakeSmsAdapter:
    """Test-only transport. It never logs, prints or sends the OTP."""

    outbox: list[FakeSmsMessage] = []

    def send_otp(self, *, phone: str, code: str) -> None:
        self.outbox.append(FakeSmsMessage(phone=phone, code=code))


def get_sms_adapter():
    backend = settings.HAYOTPLUS_SMS_BACKEND
    if backend == "fake":
        return FakeSmsAdapter()
    raise ImproperlyConfigured("Only the fake SMS adapter is available in this local slice.")
