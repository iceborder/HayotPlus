from datetime import timedelta, timezone as utc_timezone

from django.db import transaction
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework import serializers, status
from rest_framework.exceptions import APIException
from rest_framework.response import Response
from rest_framework.views import APIView

from access.services import record_access, require_patient
from environment.air import DEMO_DISTRICT, DEMO_SOURCE, DEMO_STATION
from environment.models import DemoAirObservation
from health.models import Measurement
from health.serializers import MeasurementOutput

from .models import MedicalProfile, Symptom


class SymptomConflict(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_code = "symptom_client_conflict"


class SymptomInput(serializers.Serializer):
    client_id = serializers.UUIDField()
    kind = serializers.ChoiceField(choices=Symptom.Kind.choices)
    severity = serializers.IntegerField(min_value=1, max_value=5)
    occurred_at = serializers.DateTimeField(default_timezone=utc_timezone.utc)
    note = serializers.CharField(max_length=500, allow_blank=True, default="")

    def validate_occurred_at(self, value):
        raw = self.initial_data["occurred_at"]
        parsed = parse_datetime(raw) if isinstance(raw, str) else None
        if parsed is None or timezone.is_naive(parsed):
            raise serializers.ValidationError("Supply a timestamp with a UTC offset.", code="offset_required")
        if value > timezone.now():
            raise serializers.ValidationError("Use a symptom time in the past or present.", code="future")
        return value


class SymptomOutput(serializers.ModelSerializer):
    occurred_at = serializers.DateTimeField(default_timezone=utc_timezone.utc)

    class Meta:
        model = Symptom
        fields = ["id", "kind", "severity", "occurred_at", "note"]


def reject_unknown(data, fields):
    if not isinstance(data, dict) or data.keys() - fields:
        raise serializers.ValidationError("Unexpected fields.", code="unexpected_fields")


class SymptomView(APIView):
    def post(self, request):
        require_patient(request.user)
        entry = SymptomInput(data=request.data)
        reject_unknown(request.data, entry.fields.keys())
        entry.is_valid(raise_exception=True)
        payload = entry.validated_data.copy()
        client_id = payload.pop("client_id")
        with transaction.atomic():
            symptom, created = Symptom.objects.get_or_create(owner=request.user, client_id=client_id, defaults=payload)
            if not created and any(getattr(symptom, key) != value for key, value in payload.items()):
                raise SymptomConflict()
            record_access(actor=request.user, owner_id=request.user.pk, action="create" if created else "replay",
                          object_type="symptom", object_id=symptom.pk)
        return Response(SymptomOutput(symptom).data, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class TimelineQuery(serializers.Serializer):
    period = serializers.ChoiceField(choices=(7, 30, 90), default=30)


class AirOutput(serializers.ModelSerializer):
    observed_at = serializers.DateTimeField(default_timezone=utc_timezone.utc)

    class Meta:
        model = DemoAirObservation
        fields = ["id", "observed_at", "value", "unit", "averaging_minutes", "source", "station", "quality", "district"]


class TimelineView(APIView):
    per_kind = 20

    def get(self, request):
        require_patient(request.user)
        reject_unknown(request.query_params, {"period"})
        query = TimelineQuery(data=request.query_params)
        query.is_valid(raise_exception=True)
        end = timezone.now()
        period = query.validated_data["period"]
        window = (end - timedelta(days=period), end)
        measurements = Measurement.objects.filter(owner=request.user, measured_at__range=window).order_by("-measured_at", "-id")[:self.per_kind]
        symptoms = Symptom.objects.filter(owner=request.user, occurred_at__range=window).order_by("-occurred_at", "-id")[:self.per_kind]
        air = DemoAirObservation.objects.filter(
            district=DEMO_DISTRICT, source=DEMO_SOURCE, station=DEMO_STATION, quality="synthetic",
            unit="µg/m³", averaging_minutes=60, observed_at__range=window,
        ).order_by("-observed_at", "-id")[:self.per_kind]
        rows = []
        for kind, items, serializer, time_field in (
            ("measurement", measurements, MeasurementOutput, "measured_at"),
            ("symptom", symptoms, SymptomOutput, "occurred_at"),
            ("air", air, AirOutput, "observed_at"),
        ):
            rows.extend((getattr(item, time_field), kind, serializer(item).data) for item in items)
        rows.sort(key=lambda row: row[0], reverse=True)
        record_access(actor=request.user, owner_id=request.user.pk, action="read", object_type="patient_timeline")
        return Response({"period": period, "per_kind": self.per_kind, "results": [
            {"kind": kind, "at": at.isoformat(), "entry": entry} for at, kind, entry in rows
        ]})


class MedicalProfileSerializer(serializers.ModelSerializer):
    risk_groups = serializers.ListField(
        child=serializers.ChoiceField(choices=MedicalProfile.RiskGroup.choices), max_length=len(MedicalProfile.RiskGroup),
    )

    class Meta:
        model = MedicalProfile
        fields = ["conditions", "allergies", "medications", "risk_groups"]
        extra_kwargs = {name: {"required": True} for name in ("conditions", "allergies", "medications")}

    def validate_risk_groups(self, value):
        return sorted(set(value))


class MedicalProfileView(APIView):
    def get(self, request):
        require_patient(request.user)
        profile = MedicalProfile.objects.filter(owner=request.user).first() or MedicalProfile()
        record_access(actor=request.user, owner_id=request.user.pk, action="read", object_type="medical_profile")
        return Response(MedicalProfileSerializer(profile).data)

    def put(self, request):
        require_patient(request.user)
        serializer = MedicalProfileSerializer(data=request.data)
        reject_unknown(request.data, serializer.fields.keys())
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            profile, _ = MedicalProfile.objects.update_or_create(owner=request.user, defaults=serializer.validated_data)
            record_access(actor=request.user, owner_id=request.user.pk, action="update", object_type="medical_profile")
        return Response(MedicalProfileSerializer(profile).data)
