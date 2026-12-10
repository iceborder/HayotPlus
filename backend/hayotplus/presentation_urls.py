"""Anonymous read-only routes for the public HayotPlus presentation."""

from django.db import DatabaseError, connection
from django.http import JsonResponse
from django.urls import path
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_safe


@require_safe
@never_cache
def status(request):
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
    except DatabaseError:
        return JsonResponse({"status": "unavailable", "synthetic": True}, status=503)
    return JsonResponse({"service": "HayotPlus", "mode": "presentation", "synthetic": True,
                         "database": "PostgreSQL", "status": "ready"})


urlpatterns = [path("", status), path("healthz", status), path("api/v1/presentation/", status)]
