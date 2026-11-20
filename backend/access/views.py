from datetime import timezone as dt_timezone

from django.utils.dateparse import parse_datetime
from django.utils.timezone import is_aware
from rest_framework import serializers, status
from rest_framework.generics import GenericAPIView
from rest_framework.pagination import CursorPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import MEASUREMENTS_READ, AuditEvent, ConsentGrant
from .services import account_role, grant_access, record_access, require_patient, revoke_access


class GrantInput(serializers.Serializer):
    grantee_id = serializers.IntegerField(min_value=1, max_value=2**31 - 1)
    scope = serializers.ChoiceField(choices=[MEASUREMENTS_READ])
    expires_at = serializers.DateTimeField(default_timezone=dt_timezone.utc)

    def to_internal_value(self, data):
        if hasattr(data, "keys") and set(data.keys()) - self.fields.keys():
            raise serializers.ValidationError({"non_field_errors": ["Unexpected consent fields."]})
        validated = super().to_internal_value(data)
        timestamp = data["expires_at"]
        parsed = parse_datetime(timestamp) if isinstance(timestamp, str) else None
        if parsed is None or not is_aware(parsed):
            raise serializers.ValidationError({"expires_at": "Supply an ISO 8601 timestamp with a UTC offset."})
        return validated


class GrantOutput(serializers.ModelSerializer):
    class Meta:
        model = ConsentGrant
        fields = ("id", "owner_id", "grantee_id", "scope", "created_at", "expires_at", "revoked_at")


class AuditOutput(serializers.ModelSerializer):
    class Meta:
        model = AuditEvent
        fields = ("id", "actor_id", "at", "action", "object_type", "object_id", "consent_id")


class HistoryPagination(CursorPagination):
    ordering = "-id"
    page_size = 50


class ProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        record_access(actor=user, owner_id=user.pk, action="read", object_type="profile", object_id=user.pk)
        return Response({"id": user.pk, "username": user.get_username(), "role": account_role(user)})


class ConsentListView(GenericAPIView):
    permission_classes = [IsAuthenticated]
    pagination_class = HistoryPagination
    serializer_class = GrantOutput

    def get(self, request):
        require_patient(request.user)
        grants = ConsentGrant.objects.filter(owner=request.user)
        data = self.get_serializer(self.paginate_queryset(grants), many=True).data
        record_access(actor=request.user, owner_id=request.user.pk, action="read", object_type="consent_history")
        return self.get_paginated_response(data)

    def post(self, request):
        require_patient(request.user)
        serializer = GrantInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        grant = grant_access(
            owner=request.user,
            grantee_id=data["grantee_id"],
            scope=data["scope"],
            expires_at=data["expires_at"],
        )
        return Response(GrantOutput(grant).data, status=status.HTTP_201_CREATED)


class ConsentDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, pk):
        require_patient(request.user)
        revoke_access(request.user, pk)
        return Response(status=status.HTTP_204_NO_CONTENT)


class AuditView(GenericAPIView):
    permission_classes = [IsAuthenticated]
    pagination_class = HistoryPagination
    serializer_class = AuditOutput

    def get(self, request):
        require_patient(request.user)
        history = AuditEvent.objects.filter(owner_id=request.user.pk)
        data = self.get_serializer(self.paginate_queryset(history), many=True).data
        record_access(actor=request.user, owner_id=request.user.pk, action="read", object_type="audit_history")
        return self.get_paginated_response(data)
