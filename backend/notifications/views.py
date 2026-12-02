from datetime import UTC

from django.db import transaction
from django.utils import timezone
from rest_framework import serializers
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from access.services import record_access, require_patient
from access.views import StrictSerializer
from appointments.services import lock_patient

from .models import Preference, ReminderDelivery
from .reminders import preferences, release_reminders


class PreferenceInput(StrictSerializer):
    in_app = serializers.BooleanField()
    quiet_start = serializers.TimeField(format="%H:%M", input_formats=["%H:%M"])
    quiet_end = serializers.TimeField(format="%H:%M", input_formats=["%H:%M"])


class PreferenceView(APIView):
    def get(self, request):
        require_patient(request.user)
        return Response(PreferenceInput(preferences(request.user)).data)

    @transaction.atomic
    def put(self, request):
        require_patient(request.user)
        serializer = PreferenceInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        lock_patient(request.user)
        settings, _ = Preference.objects.update_or_create(user=request.user, defaults=serializer.validated_data)
        record_access(actor=request.user, owner_id=request.user.pk, action="update", object_type="notification_preferences")
        return Response(PreferenceInput(settings).data)


class ReminderView(APIView):
    def get(self, request):
        require_patient(request.user)
        reminders, _ = release_reminders(request.user.pk)
        results = []
        for item, visit in reminders:
            clinic = visit.slot.doctor.clinic
            results.append({
                "id": item.pk, "appointment_id": item.appointment_id, "offset_hours": item.offset_hours,
                "starts_at": visit.starts_at, "available_at": item.scheduled_for.astimezone(UTC),
                "address": clinic.address, "presented_at": item.presented_at,
                "district": clinic.district, "synthetic": clinic.synthetic,
            })
        return Response({"results": results})


class ReminderPresentationView(APIView):
    def post(self, request, pk):
        require_patient(request.user)
        if request.data:
            raise ValidationError({"non_field_errors": "The request body must be empty."})
        deliveries = ReminderDelivery.objects.filter(pk=pk, appointment__patient=request.user)
        if not deliveries.filter(presented_at__isnull=True).update(presented_at=timezone.now()) and not deliveries.exists():
            raise NotFound()
        return Response(status=204)
