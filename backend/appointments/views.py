import re
from datetime import timedelta
from itertools import islice

from django.db import transaction
from django.db.models import Exists, OuterRef
from django.utils import timezone
from django.utils.crypto import constant_time_compare
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from access.districts import DISTRICTS
from access.models import AuditEvent
from access.services import account_role, record_access, require_patient
from hayotplus.http import problem
from hayotplus.offline import offline_account_stamp

from .models import Appointment, DistrictReference, Doctor, RescheduleOffer, Slot
from .offers import decide_offer, propose_offer
from .search import (
    CatalogSearchInput, ClinicScheduleInput, SlotSearchInput, clinic_schedule_page, matching_slots,
    order_by_distance, schedule_page_numbers, validate_search,
)
from .serializers import (
    AppointmentOutput, CatalogDoctorOutput, ChangeInput, ClinicLookupInput, ClinicSlotOutput, ConfirmationInput, DoctorOutput,
    RescheduleDecisionInput, RescheduleOfferInput, RescheduleOfferOutput, SlotInput, SlotOutput, SlotStatusInput,
)
from .services import (
    BookingConflict, State, active_appointment, available_slots, change_appointment, confirm_hold, hold_slot,
)


CATALOG_LIMIT = 100


def clinic_doctors(user):
    if account_role(user) != "clinic":
        raise PermissionDenied()
    return Doctor.objects.filter(clinic__staff=user, clinic__verified=True, license_verified=True)


def clinic_appointments(user):
    return Appointment.objects.filter(slot__doctor__in=clinic_doctors(user)).exclude(
        state__in=[State.HELD, State.EXPIRED],
    )


def booking_key(request):
    key = request.headers.get("Idempotency-Key", "")
    if re.fullmatch(r"[a-zA-Z0-9._-]{1,128}", key) is None:
        raise ValidationError({"idempotency_key": "Supply a valid Idempotency-Key."})
    return key


def serialize_appointment(appointment, now, offer=None):
    appointment.server_now = now
    if appointment.state == State.HELD and appointment.hold_until <= now:
        appointment.state = State.EXPIRED
    return AppointmentOutput(appointment, context={"reschedule_offer": offer}).data


class BookingView(APIView):
    def handle_exception(self, exc):
        if isinstance(exc, BookingConflict):
            return Response(
                problem(409, code=exc.code, alternatives=SlotOutput(exc.alternatives, many=True).data),
                status=409, content_type="application/problem+json",
            )
        return super().handle_exception(exc)


class DoctorListView(BookingView):
    def get(self, request):
        require_patient(request.user)
        filters = validate_search(CatalogSearchInput, request.query_params)
        doctors = Doctor.objects.filter(license_verified=True, clinic__verified=True).select_related("clinic")
        for key, field in (("specialty", "specialty"), ("district", "clinic__district")):
            if value := filters.get(key):
                doctors = doctors.filter(**{field: value})
        if "date" in filters or "max_price_uzs" in filters:
            options = matching_slots(timezone.now(), filters).filter(doctor_id=OuterRef("pk"))
            doctors = doctors.filter(Exists(options))
        doctors, origin = order_by_distance(doctors, filters)
        if language := filters.get("language"):
            # JSON-array containment is unavailable in the local SQLite demo.
            doctors = (doctor for doctor in doctors.iterator() if language in doctor.languages)
            results = list(islice(doctors, CATALOG_LIMIT))
        else:
            results = list(doctors[:CATALOG_LIMIT])
        return Response({
            "results": CatalogDoctorOutput(results, many=True).data,
            "distance_districts": list(DistrictReference.objects.filter(district__in=DISTRICTS)
                                       .order_by("district").values_list("district", flat=True)),
            "distance_origin": {"district": origin.district, "source": origin.source, "synthetic": origin.synthetic}
            if origin is not None else None,
        })


class DoctorSlotsView(BookingView):
    def get(self, request, pk):
        require_patient(request.user)
        filters = validate_search(SlotSearchInput, request.query_params)
        if not Doctor.objects.filter(pk=pk, license_verified=True, clinic__verified=True).exists():
            raise NotFound()
        slots = matching_slots(timezone.now(), filters).filter(doctor_id=pk)
        return Response({"results": SlotOutput(slots.order_by("starts_at")[:CATALOG_LIMIT], many=True).data})


class HoldView(BookingView):
    def post(self, request, pk):
        require_patient(request.user)
        if request.data:
            raise ValidationError({"non_field_errors": "The request body must be empty."})
        appointment, created = hold_slot(request.user, pk)
        return Response(serialize_appointment(appointment, timezone.now()), status=201 if created else 200)


class AppointmentListView(BookingView):
    def get(self, request):
        require_patient(request.user)
        stamp = request.headers.get("X-HayotPlus-Offline-Account")
        if stamp is not None and not constant_time_compare(stamp, offline_account_stamp(request.user)):
            raise PermissionDenied()
        return appointment_list(request.user, Appointment.objects.filter(patient=request.user))

    def post(self, request):
        require_patient(request.user)
        serializer = ConfirmationInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        appointment, created = confirm_hold(request.user, serializer.validated_data["hold_id"], booking_key(request))
        return Response(serialize_appointment(appointment, timezone.now()), status=201 if created else 200)


class AppointmentDetailView(BookingView):
    def patch(self, request, pk):
        serializer = ChangeInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        actor = request.user
        action = serializer.validated_data["action"]
        if account_role(actor) == "patient":
            if action not in {"cancel", "reschedule"}:
                raise PermissionDenied()
            scope = Appointment.objects.filter(patient=actor)
        else:
            if action == "reschedule":
                raise PermissionDenied()
            scope = clinic_appointments(actor)
        try:
            appointment = change_appointment(actor, scope, pk, **serializer.validated_data)
        except NotFound:
            record_access(actor=actor, owner_id=actor.pk, object_type="appointment", object_id=pk, action="denied")
            raise
        return Response(serialize_appointment(appointment, timezone.now()))


def appointment_list(actor, queryset, *, clinic_filters=None):
    now = timezone.now()
    queryset = queryset.select_related("slot__doctor__clinic").order_by("-starts_at", "id")
    page_numbers = {}
    if clinic_filters is None:
        appointments = list(queryset[:CATALOG_LIMIT])
    else:
        page = clinic_schedule_page(queryset, clinic_filters, CATALOG_LIMIT)
        appointments = list(page.object_list)
        page_numbers = schedule_page_numbers(page)
    offers = RescheduleOffer.objects.filter(
        appointment_id__in=[item.pk for item in appointments if item.state == State.CONFIRMED and item.starts_at > now],
        state=RescheduleOffer.State.PENDING, expires_at__gt=now,
    ).select_related("slot__doctor__clinic")
    by_appointment = {offer.appointment_id: offer for offer in offers}
    if appointments:
        events = [
            AuditEvent(actor_id=actor.pk, owner_id=appointment.patient_id, action="read",
                       object_type="appointment", object_id=str(appointment.pk))
            for appointment in appointments
        ]
        AuditEvent.objects.bulk_create(events)
    return Response({
        **page_numbers,
        "results": [
            serialize_appointment(appointment, now, by_appointment.get(appointment.pk)) for appointment in appointments
        ],
    })


class ClinicAppointmentView(BookingView):
    def get(self, request):
        scope = clinic_appointments(request.user)
        filters = validate_search(ClinicScheduleInput, request.query_params)
        return appointment_list(request.user, scope, clinic_filters=filters)


class ClinicAppointmentLookupView(BookingView):
    def post(self, request):
        scope = clinic_appointments(request.user)
        serializer = ClinicLookupInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        return appointment_list(request.user, scope.filter(pk=serializer.validated_data["reference"]))


class RescheduleOfferView(BookingView):
    def get(self, request, pk):
        scope = clinic_appointments(request.user).select_related("slot__doctor")
        appointment = scope.filter(pk=pk).first()
        if appointment is None:
            raise NotFound()
        now = timezone.now()
        if appointment.state != State.CONFIRMED or appointment.starts_at <= now:
            raise BookingConflict("offer_unavailable")
        slots = available_slots(now).filter(
            doctor__clinic_id=appointment.slot.doctor.clinic_id, starts_at__lte=now + timedelta(days=30),
        ).exclude(pk=appointment.slot_id).order_by("starts_at", "id")
        return Response({"results": SlotOutput(slots[:CATALOG_LIMIT], many=True).data})

    def post(self, request, pk):
        scope = clinic_appointments(request.user)
        serializer = RescheduleOfferInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        offer, created = propose_offer(request.user, scope, pk, serializer.validated_data["slot_id"], booking_key(request))
        return Response(RescheduleOfferOutput(offer).data, status=201 if created else 200)


class RescheduleDecisionView(BookingView):
    def patch(self, request, pk, offer_id):
        serializer = RescheduleDecisionInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        action = serializer.validated_data["action"]
        if action == "withdraw":
            scope = clinic_appointments(request.user)
        else:
            require_patient(request.user)
            scope = Appointment.objects.filter(patient=request.user)
        offer = decide_offer(request.user, scope, pk, offer_id, action)
        return Response(RescheduleOfferOutput(offer).data)


class ClinicSlotView(BookingView):
    def get(self, request):
        doctors = clinic_doctors(request.user).select_related("clinic")
        filters = validate_search(ClinicScheduleInput, request.query_params)
        slots = Slot.objects.filter(doctor__in=doctors, starts_at__gt=timezone.now()).order_by("starts_at", "pk")
        page = clinic_schedule_page(slots, filters, CATALOG_LIMIT)
        return Response({
            **schedule_page_numbers(page),
            "results": ClinicSlotOutput(page.object_list, many=True).data,
            "doctors": DoctorOutput(doctors.order_by("name", "pk"), many=True).data,
        })

    def post(self, request):
        serializer = SlotInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        if not clinic_doctors(request.user).filter(pk=data["doctor_id"]).exists():
            raise NotFound()
        if data["starts_at"] <= timezone.now():
            raise ValidationError({"starts_at": "Choose a future slot."})
        with transaction.atomic():
            slot, created = Slot.objects.get_or_create(
                doctor_id=data["doctor_id"], starts_at=data["starts_at"],
                defaults={"price_uzs": data["price_uzs"]},
            )
            if not created and slot.price_uzs != data["price_uzs"]:
                raise BookingConflict("duplicate_slot")
            if created:
                record_access(actor=request.user, owner_id=request.user.pk, action="create",
                              object_type="booking_slot", object_id=slot.pk)
        return Response(ClinicSlotOutput(slot).data, status=201 if created else 200)


class ClinicSlotStatusView(BookingView):
    @transaction.atomic
    def patch(self, request, pk):
        doctors = clinic_doctors(request.user)
        serializer = SlotStatusInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        slot = Slot.objects.select_for_update(of=("self",)).filter(pk=pk, doctor__in=doctors).first()
        if slot is None:
            raise NotFound()
        is_open = serializer.validated_data["is_open"]
        if slot.is_open == is_open:
            return Response(ClinicSlotOutput(slot).data)
        now = timezone.now()
        if slot.starts_at <= now:
            raise BookingConflict("slot_started")
        if not is_open:
            pending_offer = RescheduleOffer.objects.filter(
                slot=slot, state=RescheduleOffer.State.PENDING, appointment__state=State.CONFIRMED,
                expires_at__gt=now,
            )
            if slot.appointments.filter(active_appointment(now)).exists() or pending_offer.exists():
                raise BookingConflict("slot_in_use")
        slot.is_open = is_open
        slot.save(update_fields=["is_open"])
        record_access(actor=request.user, owner_id=request.user.pk, action="slot_opened" if is_open else "slot_closed",
                      object_type="booking_slot", object_id=slot.pk)
        return Response(ClinicSlotOutput(slot).data)
