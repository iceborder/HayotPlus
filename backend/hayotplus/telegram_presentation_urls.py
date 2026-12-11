import re
from pathlib import Path

from django.conf import settings
from django.http import FileResponse, Http404, HttpResponse, JsonResponse
from django.urls import include, path, re_path
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_safe

from access.registration_webhook import WEBHOOK_PATH, telegram_registration_webhook
from access.telegram_auth import telegram_session

from .presentation_urls import status
from .views import session_logout


FILE_TYPES = {
    ".css": "text/css",
    ".js": "text/javascript",
    ".mp4": "video/mp4",
    ".woff2": "font/woff2",
    ".webp": "image/webp",
}


def video_response(request, file):
    size = file.stat().st_size
    range_header = None
    if request.method == "GET" and not request.headers.get("If-Range"):
        range_header = request.headers.get("Range")
    if range_header is None:
        response = FileResponse(file.open("rb"), content_type="video/mp4")
    else:
        match = re.fullmatch(r"bytes=([0-9]{0,20})-([0-9]{0,20})", range_header)
        start, end = 0, size - 1
        if match:
            first, last = match.groups()
            start = int(first) if first else max(0, size - int(last or "0"))
            if first and last:
                end = min(end, int(last))
        if not match or start > end:
            response = HttpResponse(status=416, headers={"Content-Range": f"bytes */{size}"})
        else:
            with file.open("rb") as stream:
                stream.seek(start)
                response = HttpResponse(stream.read(end - start + 1), status=206, content_type="video/mp4")
            response["Content-Range"] = f"bytes {start}-{end}/{size}"
            response["Content-Length"] = str(end - start + 1)
    response["Accept-Ranges"] = "bytes"
    return response


@require_safe
@never_cache
@ensure_csrf_cookie
def bootstrap(request):
    return JsonResponse({"authenticated": request.user.is_authenticated})


@require_safe
def web(request, asset=None):
    root = settings.TELEGRAM_PRESENTATION_DIST
    status_code = 200
    if asset:
        suffix = Path(asset).suffix
        if re.fullmatch(r"[A-Za-z0-9_-]+\.[a-z0-9]+", asset) is None or suffix not in FILE_TYPES:
            raise Http404
        file = root / "assets" / asset
        content_type = FILE_TYPES[suffix]
        cache = "public, max-age=31536000, immutable"
    elif request.path == "/sos-worker.js":
        file, content_type, cache = root / "sos-worker.js", "text/javascript", "no-cache"
    else:
        file, content_type, cache = root / "index.html", "text/html", "no-cache"
        route = request.path.strip("/")
        aliases = {"account/accessibility": "accessibility", "doctors": "today", "appointments": "today",
                   "account": "alerts" if request.GET.get("tab") == "alerts" else "today"}
        route = aliases.get(route, route)
        if route:
            if re.fullmatch(r"[a-z]+(?:/[a-z]+)*", route) and (root / route / "index.html").is_file():
                file = root / route / "index.html"
            else:
                status_code = 404
    try:
        response = video_response(request, file) if content_type == "video/mp4" else FileResponse(
            file.open("rb"), content_type=content_type, status=status_code
        )
    except FileNotFoundError:
        raise Http404 from None
    response["Cache-Control"] = cache
    response["Content-Security-Policy"] = (
        "default-src 'self'; script-src 'self' https://telegram.org; "
        "connect-src 'self' https://air-quality-api.open-meteo.com https://api.open-meteo.com https://services.swpc.noaa.gov; "
        "object-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'self'"
    )
    return response


urlpatterns = [
    path("healthz", status),
    path("api/v1/presentation/", status),
    path("session-bootstrap", bootstrap),
    path("api/v1/auth/telegram/session/", telegram_session),
    path(WEBHOOK_PATH.lstrip('/'), telegram_registration_webhook),
    path("api/v1/", include("access.web_registration_urls")),
    path("api/v1/logout/", session_logout),
    path("assets/<str:asset>", web),
    path("sos-worker.js", web),
    re_path(r"^(?!(?:api|assets)(?:/|$))[^.]*$", web),
]
