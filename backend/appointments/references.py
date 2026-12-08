import re
from base64 import b32decode, b32encode
from uuid import UUID


def booking_reference(appointment_id):
    text = b32encode(appointment_id.bytes).decode("ascii").rstrip("=")
    return "-".join(text[index:index + 4] for index in range(0, len(text), 4))


def parse_booking_reference(value):
    normalized = "".join(value.split()).replace("-", "").upper()
    if not re.fullmatch(r"[A-Z2-7]{26}", normalized):
        raise ValueError("Invalid booking reference.")
    appointment_id = UUID(bytes=b32decode(normalized + "======"))
    if booking_reference(appointment_id).replace("-", "") != normalized:
        raise ValueError("Invalid booking reference.")
    return appointment_id
