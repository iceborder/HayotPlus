from datetime import timedelta

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.exceptions import APIException, NotFound
from rest_framework.pagination import CursorPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from access.services import authorize_measurement_read, record_access, require_patient

from .models import Measurement
from .serializers import MeasurementInput, MeasurementOutput


class ClientIdConflict(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "This client ID belongs to a different measurement."
    default_code = "client_id_conflict"


class HistoryQuery(serializers.Serializer):
    patient_id = serializers.IntegerField(min_value=1, max_value=2**63 - 1, required=False)
    type = serializers.ChoiceField(
        choices=Measurement.Kind.choices, required=False,
        error_messages={"invalid_choice": "Unsupported measurement type."},
    )
    period = serializers.ChoiceField(
        choices=(7, 30, 90), required=False, error_messages={"invalid_choice": "Use 7, 30 or 90 days."},
    )


class HistoryPage(CursorPagination):
    page_size = 50
    ordering = ("-measured_at", "-id")


class MeasurementHistory(APIView):
    permission_classes = [IsAuthenticated]
    default_period = 30

    def get(self, request):
        query = HistoryQuery(data=request.query_params)
        query.is_valid(raise_exception=True)
        params = query.validated_data
        owner_id = params.get("patient_id", request.user.pk)
        grant = authorize_measurement_read(request.user, owner_id, object_type="measurement_history")
        now = timezone.now()
        start = now - timedelta(days=params.get("period", self.default_period))
        entries = Measurement.objects.filter(owner_id=owner_id, measured_at__range=(start, now))
        if "type" in params:
            entries = entries.filter(type=params["type"])
        pager = HistoryPage()
        page = pager.paginate_queryset(entries, request)
        data = MeasurementOutput(page, many=True).data
        record_access(actor=request.user, owner_id=owner_id, action="read", object_type="measurement_history",
                      consent=grant)
        return pager.get_paginated_response(data)


class Measurements(MeasurementHistory):
    def post(self, request):
        require_patient(request.user)
        if request.query_params:
            raise serializers.ValidationError("Use the authenticated patient for manual entry.")
        serializer = MeasurementInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        payload = serializer.validated_data.copy()
        key = payload.pop("client_id")
        with transaction.atomic():
            entry, created = Measurement.objects.get_or_create(owner=request.user, client_id=key, defaults=payload)
            if not created:
                compared = ("type", "unit", "measured_at", "value", "systolic", "diastolic", "pulse", "confirmed")
                if any(getattr(entry, name) != payload.get(name) for name in compared):
                    raise ClientIdConflict()
            record_access(actor=request.user, owner_id=request.user.pk, action="create" if created else "replay",
                          object_type="measurement", object_id=entry.pk)
        return Response(MeasurementOutput(entry).data, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class MeasurementDetail(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        owner_id = Measurement.objects.filter(pk=pk).values_list("owner_id", flat=True).first()
        if owner_id is None:
            raise NotFound()
        grant = authorize_measurement_read(request.user, owner_id, object_type="measurement", object_id=pk)
        entry = get_object_or_404(Measurement, pk=pk)
        record_access(actor=request.user, owner_id=entry.owner_id, action="read", object_type="measurement",
                      object_id=entry.pk, consent=grant)
        return Response(MeasurementOutput(entry).data)
