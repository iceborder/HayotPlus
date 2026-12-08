from urllib.parse import urlsplit

from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework import serializers
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from access.districts import DISTRICTS
from access.models import PatientPlaces
from access.services import account_role, record_access, require_patient
from access.views import StrictSerializer
from hayotplus.http import problem

from .models import Broadcast, BroadcastFeedback


def require_operator(user):
    if account_role(user) != "operator":
        raise PermissionDenied()


class BroadcastInput(StrictSerializer):
    original_text = serializers.CharField(min_length=1, max_length=4000, trim_whitespace=False)
    source_url = serializers.URLField(max_length=400)
    district = serializers.ChoiceField(choices=DISTRICTS, allow_blank=True)
    valid_until = serializers.DateTimeField()

    def validate_original_text(self, value):
        if not value.strip():
            raise serializers.ValidationError("Supply the original text.")
        return value

    def validate_source_url(self, value):
        url = urlsplit(value)
        if url.scheme != "https" or url.username is not None or url.password is not None:
            raise serializers.ValidationError("Supply an HTTPS source URL.")
        return value

    def validate_valid_until(self, value):
        raw = self.initial_data["valid_until"]
        parsed = parse_datetime(raw) if isinstance(raw, str) else None
        if parsed is None or timezone.is_naive(parsed):
            raise serializers.ValidationError("Supply a timestamp with a UTC offset.")
        return value


class BroadcastOutput(serializers.ModelSerializer):
    synthetic = serializers.BooleanField(default=True, read_only=True)

    class Meta:
        model = Broadcast
        fields = ("id", "original_text", "source_url", "district", "issued_at", "valid_until", "state", "synthetic")


class DecisionInput(StrictSerializer):
    decision = serializers.ChoiceField(choices=["approve", "reject"])


class OperatorBroadcastsView(APIView):
    def get(self, request):
        require_operator(request.user)
        records = Broadcast.objects.order_by("-issued_at", "-id")[:100]
        return Response({"results": BroadcastOutput(records, many=True).data})

    @transaction.atomic
    def post(self, request):
        require_operator(request.user)
        serializer = BroadcastInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        now = timezone.now()
        if serializer.validated_data["valid_until"] <= now:
            raise serializers.ValidationError({"valid_until": "Choose a future time."})
        record = Broadcast.objects.create(created_by=request.user, issued_at=now, **serializer.validated_data)
        record_access(actor=request.user, owner_id=request.user.pk, action="create", object_type="broadcast", object_id=record.pk)
        return Response(BroadcastOutput(record).data, status=201)


class BroadcastDecisionView(APIView):
    @transaction.atomic
    def post(self, request, pk):
        require_operator(request.user)
        serializer = DecisionInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        record = Broadcast.objects.select_for_update().filter(pk=pk).first()
        if record is None:
            raise NotFound()
        now = timezone.now()
        destination = Broadcast.State.APPROVED if serializer.validated_data["decision"] == "approve" else Broadcast.State.REJECTED
        if record.state == destination:
            return Response(BroadcastOutput(record).data)
        if record.state != Broadcast.State.DRAFT or record.valid_until <= now:
            return Response(problem(409, code="broadcast_closed"), status=409, content_type="application/problem+json")
        record.state = destination
        record.decided_by = request.user
        record.decided_at = now
        record.save(update_fields=["state", "decided_by", "decided_at"])
        record_access(actor=request.user, owner_id=request.user.pk, action=destination, object_type="broadcast", object_id=record.pk)
        return Response(BroadcastOutput(record).data)


def approved_for(user):
    places = PatientPlaces.objects.filter(user=user).first()
    districts = {places.home, places.work, places.school} - {""} if places else set()
    return Broadcast.objects.filter(Q(district="") | Q(district__in=districts), state=Broadcast.State.APPROVED)


class PublishedBroadcastsView(APIView):
    def get(self, request):
        require_patient(request.user)
        approved = approved_for(request.user).filter(valid_until__gt=timezone.now()).order_by("-issued_at", "-id")[:20]
        return Response({"results": BroadcastOutput(approved, many=True).data})


class BroadcastHistoryView(APIView):
    def get(self, request):
        require_patient(request.user)
        records = list(approved_for(request.user).order_by("-issued_at", "-id")[:30])
        ratings = dict(BroadcastFeedback.objects.filter(owner=request.user, broadcast__in=records)
                       .values_list("broadcast_id", "useful"))
        now = timezone.now()
        return Response({"results": [
            {**BroadcastOutput(record).data, "expired": record.valid_until <= now, "useful": ratings.get(record.pk)}
            for record in records
        ]})


class FeedbackInput(StrictSerializer):
    useful = serializers.BooleanField()


class BroadcastFeedbackView(APIView):
    @transaction.atomic
    def put(self, request, pk):
        require_patient(request.user)
        if not approved_for(request.user).filter(pk=pk).exists():
            raise NotFound()
        serializer = FeedbackInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        useful = serializer.validated_data["useful"]
        BroadcastFeedback.objects.update_or_create(owner=request.user, broadcast_id=pk, defaults={"useful": useful})
        return Response({"useful": useful})
