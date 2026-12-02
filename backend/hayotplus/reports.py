import csv
from datetime import timedelta

from django.http import HttpResponse
from django.utils import timezone
from rest_framework.decorators import api_view, content_negotiation_class, parser_classes
from rest_framework.exceptions import ValidationError
from rest_framework.negotiation import DefaultContentNegotiation
from rest_framework.parsers import FormParser

from access.services import record_access, require_patient
from health.models import Measurement

from .cabinet import matches_cabinet_session
from .http import problem_response


class ReportNegotiation(DefaultContentNegotiation):
    def select_renderer(self, request, renderers, format_suffix=None):
        # The export writes a CSV response directly. DRF uses JSON for problems.
        return renderers[0], renderers[0].media_type


@api_view(["GET", "POST"])
@content_negotiation_class(ReportNegotiation)
@parser_classes([FormParser])
def health_report(request):
    require_patient(request.user)
    if request.method == "POST":
        query = request.data.copy()
        stamps = query.pop("cabinet_session", [])
        if (request.headers.get("Authorization") or len(stamps) != 1
                or not matches_cabinet_session(request, stamps[0])):
            return problem_response(403, errors="cabinet_session_changed")
        query.pop("csrfmiddlewaretoken", None)
    else:
        query = request.query_params
    if set(query) - {"period", "type", "lang", "output"}:
        raise ValidationError({"query": "Unsupported query parameter."})
    if any(len(query.getlist(key)) > 1 for key in ("period", "lang", "output")):
        raise ValidationError({"query": "Supply each scalar filter once."})
    period = query.get("period", "30")
    lang = query.get("lang", "ru")
    types = query.getlist("type") or Measurement.Kind.values
    if (period not in {"7", "30", "90"} or lang not in {"ru", "uz-Latn", "uz-Cyrl"}
            or query.get("output", "csv") != "csv"):
        raise ValidationError({"query": "Invalid period, locale or output."})
    if len(types) > len(Measurement.Kind) or set(types) - set(Measurement.Kind.values):
        raise ValidationError({"type": "Select supported measurements."})
    now = timezone.now()
    rows = list(Measurement.objects.filter(
        owner=request.user, type__in=types, measured_at__gte=now - timedelta(days=int(period)),
        measured_at__lte=now,
    ).order_by("measured_at", "pk")[:10001])
    if len(rows) > 10000:
        raise ValidationError({"period": "Choose a shorter period or fewer indicators."})
    record_access(actor=request.user, owner_id=request.user.pk, action="export", object_type="measurement_report")
    response = HttpResponse("\ufeff", content_type="text/csv; charset=utf-8")
    response["Content-Disposition"] = 'attachment; filename="hayotplus-measurements.csv"'
    writer = csv.writer(response)
    writer.writerow(("measured_at_utc", "type", "unit", "value", "systolic", "diastolic", "pulse_bpm", "source", "quality"))
    writer.writerows((
        item.measured_at.isoformat(), item.type, item.unit, item.value, item.systolic, item.diastolic,
        item.pulse, item.source, "user_reconfirmed" if item.confirmed else "user_reported",
    ) for item in rows)
    return response
