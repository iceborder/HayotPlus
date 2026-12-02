from uuid import uuid4

from django.conf import settings
from django.contrib.auth import authenticate, get_user_model, login, logout
from django.http import FileResponse, JsonResponse
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.authentication import SessionAuthentication
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from access.services import account_role, record_access
from access.throttling import limit_password_login
from access.staff_auth import (
    STAFF_SESSION_AGE, STAFF_SESSION_KEY, requires_staff_totp, staff_marker, staff_secret, verify_staff_totp,
)

from .cabinet import cabinet_session_stamp
from .http import problem_response
from .offline import offline_account_stamp


@require_GET
@ensure_csrf_cookie
def session_bootstrap(request):
    response = {"synthetic": True, "cabinet_session": cabinet_session_stamp(request)}
    if request.user.is_authenticated and account_role(request.user) == "patient":
        response["offline_account"] = offline_account_stamp(request.user)
    return JsonResponse(response)


@require_GET
def asset(request, name):
    if name != "openapi.yaml":
        return problem_response(404)
    return FileResponse((settings.BASE_DIR / name).open("rb"), content_type="application/yaml")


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
def demo_register(request):
    SessionAuthentication().enforce_csrf(request)
    if request.user.is_authenticated:
        return problem_response(409)
    name = request.data.get("name") if isinstance(request.data, dict) else None
    name = " ".join(name.split()) if isinstance(name, str) else ""
    if (not 2 <= len(name) <= 40 or sum(char.isalpha() for char in name) < 2
            or not all(char.isalpha() or char in " -'’‘ʻʼ" for char in name)):
        return problem_response(400)
    user = get_user_model().objects.create_user(
        username=f"demo-{uuid4().hex}", first_name=name,
    )
    login(request, user)
    return Response({"synthetic": True, "user_id": user.pk}, status=201)


@api_view(["POST"])
@permission_classes([AllowAny])
def session_login(request):
    SessionAuthentication().enforce_csrf(request)
    if not isinstance(request.data, dict):
        return problem_response(400)
    name, password = request.data.get("username"), request.data.get("password")
    if not isinstance(name, str) or not isinstance(password, str) or len(name) > 150 or len(password) > 4096:
        return problem_response(400)
    limit_password_login(request, name)
    user = authenticate(request, username=name, password=password)
    if user is None:
        return problem_response(403)
    if requires_staff_totp(user):
        secret = staff_secret(user)
        if secret is None or not verify_staff_totp(user, secret, request.data.get("totp")):
            return problem_response(403)
        login(request, user)
        request.session[STAFF_SESSION_KEY] = staff_marker(user, secret)
        request.session.set_expiry(timezone.now() + STAFF_SESSION_AGE)
        record_access(actor=user, owner_id=user.pk, action="login", object_type="staff_session")
        return Response({"user_id": user.pk})
    login(request, user)
    return Response({"user_id": user.pk})


@api_view(["POST"])
@authentication_classes([SessionAuthentication])
def session_logout(request):
    logout(request)
    return Response(status=204)
