from datetime import timezone as utc

from django.utils.dateparse import parse_datetime
from django.utils.timezone import is_aware
from rest_framework import serializers

from access.views import StrictSerializer

from .models import Appointment, Doctor, RescheduleOffer, Slot
from .references import booking_reference, parse_booking_reference


class DoctorOutput(serializers.ModelSerializer):
    clinic = serializers.CharField(source="clinic.name")
    address = serializers.CharField(source="clinic.address")
    district = serializers.CharField(source="clinic.district")
    synthetic = serializers.BooleanField(source="clinic.synthetic")

    class Meta:
        model = Doctor
        fields = ("id", "name", "clinic", "address", "district", "specialty", "languages", "synthetic")


class CatalogDoctorOutput(DoctorOutput):
    distance_km = serializers.SerializerMethodField()

    class Meta(DoctorOutput.Meta):
        fields = DoctorOutput.Meta.fields + ("distance_km",)

    def get_distance_km(self, doctor):
        value = getattr(doctor, "distance_km", None)
        return None if value is None else round(value, 1)


class SlotOutput(serializers.ModelSerializer):
    doctor_id = serializers.IntegerField()

    class Meta:
        model = Slot
        fields = ("id", "doctor_id", "starts_at", "price_uzs")


class ClinicSlotOutput(SlotOutput):
    class Meta(SlotOutput.Meta):
        fields = SlotOutput.Meta.fields + ("is_open",)


class SlotStatusInput(StrictSerializer):
    is_open = serializers.BooleanField()


class RescheduleOfferOutput(serializers.ModelSerializer):
    doctor = DoctorOutput(source="slot.doctor")
    replacement_id = serializers.SerializerMethodField()

    class Meta:
        model = RescheduleOffer
        fields = ("id", "appointment_id", "slot_id", "doctor", "state", "starts_at",
                  "price_uzs", "expires_at", "replacement_id")

    def get_replacement_id(self, offer):
        return offer.appointment.replacement_id if offer.state == RescheduleOffer.State.ACCEPTED else None


class AppointmentOutput(serializers.ModelSerializer):
    doctor = DoctorOutput(source="slot.doctor")
    server_now = serializers.DateTimeField(read_only=True)
    replacement_id = serializers.UUIDField(allow_null=True)
    reschedule_offer = serializers.SerializerMethodField()
    booking_reference = serializers.SerializerMethodField()

    class Meta:
        model = Appointment
        fields = ("id", "booking_reference", "slot_id", "doctor", "state", "starts_at", "price_uzs", "hold_until",
                  "server_now", "replacement_id", "reschedule_offer", "cancellation_reason", "cancelled_by")

    def get_reschedule_offer(self, appointment):
        offer = self.context.get("reschedule_offer")
        return RescheduleOfferOutput(offer).data if offer is not None else None

    def get_booking_reference(self, appointment):
        if appointment.state in {Appointment.State.HELD, Appointment.State.EXPIRED}:
            return None
        return booking_reference(appointment.pk)


class ClinicLookupInput(StrictSerializer):
    reference = serializers.CharField(max_length=64)

    def validate_reference(self, value):
        try:
            return parse_booking_reference(value)
        except ValueError as error:
            raise serializers.ValidationError(str(error)) from error


class ConfirmationInput(StrictSerializer):
    hold_id = serializers.UUIDField()


class RescheduleOfferInput(StrictSerializer):
    slot_id = serializers.IntegerField(min_value=1, max_value=2**63 - 1)


class RescheduleDecisionInput(StrictSerializer):
    action = serializers.ChoiceField(choices=["accept", "decline", "withdraw"])


class ChangeInput(StrictSerializer):
    action = serializers.ChoiceField(choices=["cancel", "reschedule", "arrive", "complete", "no_show"])
    slot_id = serializers.IntegerField(required=False, min_value=1, max_value=2**63 - 1)
    cancellation_reason = serializers.ChoiceField(choices=Appointment.CancellationReason, required=False)

    def validate(self, data):
        if ("slot_id" in data) != (data["action"] == "reschedule"):
            raise serializers.ValidationError({"slot_id": "Supply the target slot only when rescheduling."})
        if "cancellation_reason" in data and data["action"] != "cancel":
            raise serializers.ValidationError({"cancellation_reason": "Supply a reason only when cancelling."})
        return data


class SlotInput(StrictSerializer):
    doctor_id = serializers.IntegerField(min_value=1, max_value=2**63 - 1)
    starts_at = serializers.DateTimeField(default_timezone=utc.utc)
    price_uzs = serializers.IntegerField(min_value=0, max_value=2**31 - 1)

    def validate_starts_at(self, value):
        raw = self.initial_data["starts_at"]
        parsed = parse_datetime(raw) if isinstance(raw, str) else None
        if parsed is None or not is_aware(parsed):
            raise serializers.ValidationError("Supply a timestamp with a UTC offset.")
        return value
