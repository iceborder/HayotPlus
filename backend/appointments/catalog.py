from urllib.parse import urlsplit

from django.db import transaction
from django.db.models import F
from rest_framework import serializers
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from access.districts import DISTRICTS
from access.services import account_role, record_access
from access.views import StrictSerializer
from hayotplus.http import problem

from .models import CatalogVerification, Clinic, Doctor


CLINIC_FIELDS = ("id", "name", "address", "district", "verified", "synthetic")
DOCTOR_FIELDS = ("id", "name", "clinic_id", "specialty", "languages", "license_verified")


def require_catalog_admin(user):
    if account_role(user) != "catalog-admin":
        raise PermissionDenied()


class CatalogDecision(StrictSerializer):
    verified = serializers.BooleanField()
    reference = serializers.CharField(max_length=120, required=False)
    source_url = serializers.URLField(max_length=400, required=False)

    def validate_source_url(self, value):
        parsed = urlsplit(value)
        if parsed.scheme != "https" or parsed.username is not None or parsed.password is not None:
            raise serializers.ValidationError("Use an HTTPS source URL without credentials.")
        return value

    def validate(self, data):
        if "reference" in data or "source_url" in data:
            if not data["verified"] or not data.keys() >= {"reference", "source_url"}:
                raise serializers.ValidationError("Supply both evidence fields when approving.")
        return data


class ClinicDraftInput(StrictSerializer):
    draft_id = serializers.UUIDField()
    name = serializers.CharField(max_length=120)
    address = serializers.CharField(max_length=200)
    district = serializers.ChoiceField(choices=DISTRICTS)
    synthetic = serializers.BooleanField()


class DoctorDraftInput(StrictSerializer):
    draft_id = serializers.UUIDField()
    clinic_id = serializers.PrimaryKeyRelatedField(
        source="clinic", queryset=Clinic.objects.all(), pk_field=serializers.IntegerField(min_value=1, max_value=2**63 - 1),
    )
    name = serializers.CharField(max_length=120)
    specialty = serializers.SlugField(max_length=48)
    languages = serializers.ListField(
        child=serializers.ChoiceField(choices=["ru", "uz-Latn", "uz-Cyrl"]), min_length=1, max_length=3,
    )

    def validate_languages(self, values):
        return sorted(set(values))


def with_evidence(kind, items):
    latest = {}
    ids = [item["id"] for item in items]
    documents = CatalogVerification.objects.filter(kind=kind, entity_id__in=ids).order_by("-pk")
    for record in documents:
        latest.setdefault(record.entity_id, {"reference": record.reference, "source_url": record.source_url})
    for item in items:
        item["evidence"] = latest.get(item["id"])
    return items


class CatalogReviewView(APIView):
    def get(self, request):
        require_catalog_admin(request.user)
        clinics = Clinic.objects.order_by("verified", "name", "pk")
        doctors = Doctor.objects.order_by("license_verified", "name", "pk")
        return Response({
            "clinics": with_evidence("clinics", list(clinics.values(*CLINIC_FIELDS)[:100])),
            "doctors": with_evidence("doctors", list(doctors.values(
                *DOCTOR_FIELDS, clinic_name=F("clinic__name"), synthetic=F("clinic__synthetic"),
            )[:100])),
        })


class CatalogDraftView(APIView):
    @transaction.atomic
    def post(self, request, kind):
        require_catalog_admin(request.user)
        configuration = {
            "clinics": (Clinic, ClinicDraftInput, "verified"),
            "doctors": (Doctor, DoctorDraftInput, "license_verified"),
        }
        if kind not in configuration:
            raise NotFound()
        model, input_class, field = configuration[kind]
        serializer = input_class(data=request.data)
        serializer.is_valid(raise_exception=True)
        values = serializer.validated_data
        draft_id = values["draft_id"]
        defaults = {key: value for key, value in values.items() if key != "draft_id"}
        item, created = model.objects.get_or_create(draft_id=draft_id, defaults=defaults)
        if not created and any(getattr(item, key) != value for key, value in defaults.items()):
            return Response(problem(409, code="catalog_draft_id_reused"), status=409,
                            content_type="application/problem+json")
        if created:
            record_access(actor=request.user, owner_id=request.user.pk, action="create",
                          object_type=f"catalog_{kind}", object_id=item.pk)
        return Response({"id": item.pk, "verified": getattr(item, field)}, status=201 if created else 200)


class CatalogDecisionView(APIView):
    @transaction.atomic
    def patch(self, request, kind, pk):
        require_catalog_admin(request.user)
        allowed = {"clinics": (Clinic, "verified"), "doctors": (Doctor, "license_verified")}
        if kind not in allowed:
            raise NotFound()
        model, field = allowed[kind]
        serializer = CatalogDecision(data=request.data)
        serializer.is_valid(raise_exception=True)
        item = model.objects.select_for_update().filter(pk=pk).first()
        if item is None:
            raise NotFound()
        verified = serializer.validated_data["verified"]
        if getattr(item, field) != verified:
            synthetic = item.synthetic if kind == "clinics" else item.clinic.synthetic
            evidence = serializer.validated_data
            if verified and not synthetic and "reference" not in evidence:
                raise serializers.ValidationError({"reference": "Supply verification evidence for this record."})
            setattr(item, field, verified)
            item.save(update_fields=[field])
            audit = record_access(
                actor=request.user, owner_id=request.user.pk, action="approve" if verified else "revoke",
                object_type=f"catalog_{kind}", object_id=item.pk,
            )
            if "reference" in evidence:
                CatalogVerification.objects.create(
                    kind=kind, entity_id=item.pk, reference=evidence["reference"],
                    source_url=evidence["source_url"], audit=audit,
                )
        return Response({"id": item.pk, "verified": verified})
