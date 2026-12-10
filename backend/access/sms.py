from collections import deque
from dataclasses import dataclass
from threading import Lock
from time import monotonic

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured


@dataclass(frozen=True, repr=False)
class FakeSmsMessage:
    phone: str
    code: str


class _ExpiringOutbox:
    """Bounded, process-local test messages; never a delivery mechanism."""

    MAX_MESSAGES = 100
    LIFETIME_SECONDS = 300

    def __init__(self):
        self._messages = deque(maxlen=self.MAX_MESSAGES)
        self._lock = Lock()

    def _expire(self, now):
        while self._messages and self._messages[0][0] <= now:
            self._messages.popleft()

    def append(self, message):
        with self._lock:
            now = monotonic()
            self._expire(now)
            self._messages.append((now + self.LIFETIME_SECONDS, message))

    def clear(self):
        with self._lock:
            self._messages.clear()

    def __len__(self):
        with self._lock:
            self._expire(monotonic())
            return len(self._messages)

    def __getitem__(self, index):
        with self._lock:
            self._expire(monotonic())
            return tuple(message for _, message in self._messages)[index]


class FakeSmsAdapter:
    """Test-only transport. It never logs, prints or sends the OTP."""

    outbox = _ExpiringOutbox()

    def send_otp(self, *, phone: str, code: str) -> None:
        if getattr(settings, "HAYOTPLUS_PRODUCTION", False):
            raise ImproperlyConfigured("Fake SMS is forbidden in production.")
        self.outbox.append(FakeSmsMessage(phone=phone, code=code))


def get_sms_adapter():
    backend = settings.HAYOTPLUS_SMS_BACKEND
    if backend == "fake" and not getattr(settings, "HAYOTPLUS_PRODUCTION", False):
        return FakeSmsAdapter()
    raise ImproperlyConfigured("No approved SMS transport is available.")
