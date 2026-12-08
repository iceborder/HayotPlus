from django.conf import settings
from django.core.cache import cache
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from access.services import account_role
from environment.air import current_air

from .weather import WEATHER_CHECK_KEY, WEATHER_KEY


class SourceStatusView(APIView):
    def get(self, request):
        if account_role(request.user) != "catalog-admin":
            raise PermissionDenied()
        air = current_air(timezone.now())
        observation = air["observation"] or {}
        weather = cache.get(WEATHER_CHECK_KEY)
        weather_state = "not_checked"
        if weather:
            if weather["succeeded"]:
                weather_state = "cached" if cache.get(WEATHER_KEY) else "last_check_succeeded"
            else:
                weather_state = "last_check_failed"
        weather = weather or {}
        return Response({
            "weather": {
                "state": weather_state,
                "last_checked_at": weather.get("last_checked_at"),
                "last_success_at": weather.get("last_success_at"),
            },
            "demo_air": {"freshness": air["freshness"], "observed_at": observation.get("observed_at")},
            "air_web": {
                "forecast_enabled": settings.AIR_WEB_FORECAST_ENABLED,
                "stations_enabled": settings.AIR_WEB_MAP_ENABLED,
            },
        })
