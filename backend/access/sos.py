from django.db import transaction
from django.utils.dateparse import parse_datetime
from django.utils.timezone import is_aware
from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from hayotplus.http import problem

from .models import SosEvent
from .services import record_access, require_patient
from .views import StrictSerializer


class SosInput(StrictSerializer):
    client_id = serializers.UUIDField()
    started_at = serializers.DateTimeField()
    outcome = serializers.ChoiceField(choices=SosEvent.Outcome.values)

    def validate_started_at(self, value):
        raw = self.initial_data["started_at"]
        parsed = parse_datetime(raw) if isinstance(raw, str) else None
        if parsed is None or not is_aware(parsed):
            raise serializers.ValidationError("Supply a timestamp with a UTC offset.")
        return value


class SosView(APIView):
    @transaction.atomic
    def post(self, request):
        require_patient(request.user)
        serializer = SosInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        event, created = SosEvent.objects.get_or_create(
            patient=request.user,
            client_id=data["client_id"],
            defaults={"started_at": data["started_at"], "outcome": data["outcome"]},
        )
        if not created and (event.started_at, event.outcome) != (data["started_at"], data["outcome"]):
            return Response(
                problem(409, code="sos_event_mismatch"), status=409, content_type="application/problem+json",
            )
        if created:
            record_access(
                actor=request.user, owner_id=request.user.pk, action=event.outcome,
                object_type="sos_event", object_id=event.pk,
            )
        return Response(
            {"id": event.pk, "recorded_at": event.recorded_at, "outcome": event.outcome},
            status=201 if created else 200,
        )
