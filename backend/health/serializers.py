from collections.abc import Mapping
from datetime import timezone as dt_timezone

from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework import serializers

from .models import Measurement


UNITS = {
    Measurement.Kind.BLOOD_PRESSURE: "mmHg",
    Measurement.Kind.PULSE: "bpm",
    Measurement.Kind.GLUCOSE: "mmol/L",
    Measurement.Kind.TEMPERATURE: "°C",
    Measurement.Kind.WEIGHT: "kg",
    Measurement.Kind.SPO2: "%",
}


class TimestampWithOffset(serializers.DateTimeField):
    def to_internal_value(self, data):
        try:
            instant = parse_datetime(data) if isinstance(data, str) else None
        except (OverflowError, ValueError):
            instant = None
        if instant is None or timezone.is_naive(instant):
            raise serializers.ValidationError("Use ISO 8601 with an explicit UTC offset.")
        return super().to_internal_value(data)


class MeasurementInput(serializers.Serializer):
    client_id = serializers.UUIDField()
    type = serializers.ChoiceField(
        choices=Measurement.Kind.choices, error_messages={"invalid_choice": "Unsupported measurement type."}
    )
    unit = serializers.CharField(max_length=8)
    measured_at = TimestampWithOffset(default_timezone=dt_timezone.utc)
    systolic = serializers.IntegerField(min_value=1, max_value=32767, required=False)
    diastolic = serializers.IntegerField(min_value=1, max_value=32767, required=False)
    pulse = serializers.IntegerField(min_value=1, max_value=32767, required=False)
    value = serializers.DecimalField(max_digits=8, decimal_places=2, required=False)
    confirmed = serializers.BooleanField(default=False)

    def to_internal_value(self, data):
        if isinstance(data, Mapping) and set(data) - set(self.fields):
            raise serializers.ValidationError({"non_field_errors": ["Unexpected measurement field."]})
        return super().to_internal_value(data)

    def validate(self, attrs):
        kind = attrs["type"]
        if attrs["unit"] != UNITS[kind]:
            raise serializers.ValidationError({"unit": "Incorrect unit for this measurement type."})
        if attrs["measured_at"] > timezone.now():
            raise serializers.ValidationError({"measured_at": "A measurement cannot be in the future."})
        if kind == Measurement.Kind.BLOOD_PRESSURE:
            if "systolic" not in attrs or "diastolic" not in attrs or "value" in attrs:
                raise serializers.ValidationError("Blood pressure requires systolic and diastolic fields.")
            # AC-02 input check only. It does not classify risk or issue an alert.
            if attrs["systolic"] >= 300 or attrs["diastolic"] > attrs["systolic"]:
                if not attrs["confirmed"]:
                    raise serializers.ValidationError({"confirmed": "Confirm this reading."}, code="confirmation_required")
        else:
            if "value" not in attrs or {"systolic", "diastolic", "pulse"}.intersection(attrs):
                raise serializers.ValidationError("This measurement type requires a single value.")
            if attrs["value"] <= 0 or (kind == Measurement.Kind.SPO2 and attrs["value"] > 100):
                raise serializers.ValidationError({"value": "Invalid value for this measurement type."})
        return attrs


class MeasurementOutput(serializers.ModelSerializer):
    quality = serializers.SerializerMethodField()
    pulse_unit = serializers.SerializerMethodField()
    measured_at = serializers.DateTimeField(default_timezone=dt_timezone.utc)

    class Meta:
        model = Measurement
        fields = ["id", "client_id", "type", "unit", "measured_at", "systolic", "diastolic",
                  "pulse", "pulse_unit", "value", "confirmed", "source", "quality"]

    def get_quality(self, obj):
        return "user_reconfirmed" if obj.confirmed else "user_reported"

    def get_pulse_unit(self, obj):
        return "bpm" if obj.pulse is not None else None
