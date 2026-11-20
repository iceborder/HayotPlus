from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .air import DEMO_DISTRICT, DIGEST_COPY, current_air, digest_text


def validate_query(request, allowed):
    if set(request.query_params) - allowed:
        raise ValidationError("Unsupported query parameter for this demo.")
    if any(len(values) != 1 for _, values in request.query_params.lists()):
        raise ValidationError("Each query parameter must occur once.")
    if request.query_params.get("district", DEMO_DISTRICT) != DEMO_DISTRICT:
        raise ValidationError({"district": "Unsupported demo district."})


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def air_current(request):
    validate_query(request, {"district"})
    return Response(current_air(timezone.now()), headers={"Cache-Control": "no-store"})


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def advice_digest(request):
    validate_query(request, {"district", "locale"})
    locale = request.query_params.get("locale", "ru")
    if locale not in DIGEST_COPY:
        raise ValidationError({"locale": "Supported locales: ru, uz-Latn, uz-Cyrl."})
    payload = current_air(timezone.now())
    payload.update(method="template", locale=locale, text=digest_text(payload, locale))
    return Response(payload, headers={"Cache-Control": "no-store", "Content-Language": locale})
