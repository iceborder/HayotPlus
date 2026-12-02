from datetime import date, datetime, time, timedelta
from math import radians
from zoneinfo import ZoneInfo

from django.core.paginator import Paginator
from django.db.models import Case, F, FloatField, Value, When
from django.db.models.functions import ASin, Cast, Cos, Greatest, Least, Power, Radians, Sin, Sqrt
from rest_framework import serializers

from access.districts import DISTRICTS
from access.views import StrictSerializer

from .models import DistrictReference
from .services import available_slots


TASHKENT = ZoneInfo("Asia/Tashkent")
SEARCH_DAYS = 30


class SlotSearchInput(StrictSerializer):
    date = serializers.DateField(required=False, input_formats=["%Y-%m-%d"])
    time_from = serializers.TimeField(required=False, input_formats=["%H:%M"])
    time_before = serializers.TimeField(required=False, input_formats=["%H:%M"])
    max_price_uzs = serializers.IntegerField(required=False, min_value=0, max_value=2**31 - 1)

    def validate(self, data):
        start, end = data.get("time_from"), data.get("time_before")
        if (start is not None or end is not None) and "date" not in data:
            raise serializers.ValidationError({"date": "A date is required for the time filter."})
        if start is not None and end is not None and start >= end:
            raise serializers.ValidationError({"time_before": "Choose an end after the start."})
        return data


class CatalogSearchInput(SlotSearchInput):
    specialty = serializers.SlugField(required=False, max_length=48, allow_blank=True)
    language = serializers.ChoiceField(required=False, choices=["ru", "uz-Latn", "uz-Cyrl"], allow_blank=True)
    district = serializers.SlugField(required=False, max_length=48, allow_blank=True)
    from_district = serializers.ChoiceField(required=False, choices=DISTRICTS)
    max_distance_km = serializers.IntegerField(required=False, min_value=1, max_value=100)

    def validate(self, data):
        data = super().validate(data)
        if "max_distance_km" in data and "from_district" not in data:
            raise serializers.ValidationError({"from_district": "Choose a starting district."})
        return data


class ClinicScheduleInput(StrictSerializer):
    date = serializers.DateField(required=False, input_formats=["%Y-%m-%d"])
    page = serializers.IntegerField(default=1, min_value=1)

    def validate_date(self, value):
        if value in (date.min, date.max):
            raise serializers.ValidationError("Choose a date with a full calendar day.")
        return value


def validate_search(serializer_class, params):
    if any(len(values) != 1 for _, values in params.lists()):
        raise serializers.ValidationError("Each query parameter must occur once.")
    serializer = serializer_class(data=params)
    serializer.is_valid(raise_exception=True)
    return serializer.validated_data


def clinic_schedule_page(queryset, filters, page_size):
    if day := filters.get("date"):
        start = datetime.combine(day, time.min, tzinfo=TASHKENT)
        queryset = queryset.filter(starts_at__gte=start, starts_at__lt=start + timedelta(days=1))
        queryset = queryset.order_by("starts_at", "pk")
    return Paginator(queryset, page_size).get_page(filters["page"])


def schedule_page_numbers(page):
    return {"page": page.number, "total_pages": page.paginator.num_pages}


def matching_slots(now, filters):
    cutoff = now + timedelta(days=SEARCH_DAYS)
    slots = available_slots(now).filter(starts_at__lte=cutoff)
    day = filters.get("date")
    if day is not None:
        if not now.astimezone(TASHKENT).date() <= day <= cutoff.astimezone(TASHKENT).date():
            return slots.none()
        start = datetime.combine(day, filters.get("time_from", time.min), tzinfo=TASHKENT)
        if end_time := filters.get("time_before"):
            end = datetime.combine(day, end_time, tzinfo=TASHKENT)
        else:
            end = datetime.combine(day + timedelta(days=1), time.min, tzinfo=TASHKENT)
        slots = slots.filter(starts_at__gte=start, starts_at__lt=end)
    if "max_price_uzs" in filters:
        slots = slots.filter(price_uzs__lte=filters["max_price_uzs"])
    return slots


def order_by_distance(doctors, filters):
    district = filters.get("from_district")
    if district is None:
        return doctors.order_by("name", "pk"), None
    origin = DistrictReference.objects.filter(pk=district).first()
    if origin is None:
        raise serializers.ValidationError({"from_district": "Distance is unavailable for this district."})

    clinic_lat = Radians(Cast("clinic__latitude", FloatField()))
    clinic_lon = Radians(Cast("clinic__longitude", FloatField()))
    origin_lat, origin_lon = radians(float(origin.latitude)), radians(float(origin.longitude))
    angle = Power(Sin((clinic_lat - origin_lat) / 2.0), 2.0) + (
        Cos(clinic_lat) * Cos(Value(origin_lat)) * Power(Sin((clinic_lon - origin_lon) / 2.0), 2.0)
    )
    distance = 2.0 * 6371.0088 * ASin(Sqrt(Least(1.0, Greatest(0.0, angle))))
    doctors = doctors.annotate(distance_km=Case(
        When(clinic__synthetic=origin.synthetic, clinic__latitude__isnull=False, then=distance),
        output_field=FloatField(),
    ))
    if "max_distance_km" in filters:
        doctors = doctors.filter(distance_km__lte=filters["max_distance_km"])
    return doctors.order_by(F("distance_km").asc(nulls_last=True), "name", "pk"), origin
