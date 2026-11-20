from pathlib import Path
from uuid import uuid4

from django.conf import settings
from django.contrib.auth import authenticate, get_user_model, login, logout
from django.http import FileResponse
from django.shortcuts import render
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET
from rest_framework.decorators import api_view, permission_classes
from rest_framework.authentication import SessionAuthentication
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .http import problem_response
from .labels import LABELS


@require_GET
@ensure_csrf_cookie
def diary(request):
    lang = request.GET.get("lang", "ru")
    if lang not in LABELS:
        lang = "ru"
    return render(request, "diary.html", {"t": LABELS[lang], "lang": lang})


@require_GET
def asset(request, name):
    base = settings.BASE_DIR.parent
    files = {
        "tokens.css": base / "design-system" / "tokens.css",
        "diary.css": base / "clients/web/diary.css",
        "diary.js": base / "clients/web/diary.js",
        "openapi.yaml": base / "backend/openapi.yaml",
    }
    if name not in files:
        return problem_response(404)
    types = {".css": "text/css", ".js": "text/javascript", ".yaml": "application/yaml"}
    return FileResponse(files[name].open("rb"), content_type=types[Path(name).suffix])


@api_view(["POST"])
@permission_classes([AllowAny])
def demo_session(request):
    SessionAuthentication().enforce_csrf(request)
    if not request.user.is_authenticated:
        # Each browser starts with a private, synthetic diary and no reusable password.
        user = get_user_model().objects.create_user(username=f"demo-{uuid4().hex}")
        login(request, user)
    return Response({"synthetic": True, "user_id": request.user.pk})


@api_view(["POST"])
@permission_classes([AllowAny])
def session_login(request):
    SessionAuthentication().enforce_csrf(request)
    if not isinstance(request.data, dict):
        return problem_response(400)
    name, password = request.data.get("username"), request.data.get("password")
    if not isinstance(name, str) or not isinstance(password, str):
        return problem_response(400)
    user = authenticate(request, username=name, password=password)
    if user is None:
        return problem_response(403)
    login(request, user)
    return Response({"user_id": user.pk})


@api_view(["POST"])
def session_logout(request):
    logout(request)
    return Response(status=204)
