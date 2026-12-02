from http import HTTPStatus
from ipaddress import ip_address

from django.http import JsonResponse
from rest_framework.views import exception_handler

from .cabinet import matches_cabinet_session


def problem(status, **extra):
    return {"type": "about:blank", "title": HTTPStatus(status).phrase, "status": status, **extra}


def problem_response(status, **extra):
    return JsonResponse(problem(status, **extra), status=status, content_type="application/problem+json")


def csrf_error(request, reason=""):
    return problem_response(403)


def api_exception(exc, context):
    response = exception_handler(exc, context)
    if response is not None:
        # Only field/error codes. Validator messages can interpolate submitted values.
        codes = exc.get_codes() if hasattr(exc, "get_codes") else None
        response.data = problem(response.status_code, errors=codes)
        response.content_type = "application/problem+json"
    return response


class LocalDemoMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        try:
            local = ip_address(request.META.get("REMOTE_ADDR", "")).is_loopback
        except ValueError:
            local = False
        if not local:
            return problem_response(403)
        response = self.get_response(request)
        response["Cache-Control"] = "no-store, private"
        response["Referrer-Policy"] = "no-referrer"
        response["Content-Security-Policy"] = (
            "default-src 'self'; script-src 'self'; style-src 'self'; "
            "object-src 'none'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'"
        )
        return response


class CabinetSessionMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        stamp = request.headers.get("X-HayotPlus-Cabinet-Session")
        if request.path_info.startswith("/api/v1/") and stamp is not None:
            if request.headers.get("Authorization") or not matches_cabinet_session(request, stamp):
                response = problem_response(403, errors="cabinet_session_changed")
                response["Cache-Control"] = "no-store, private"
                return response
        return self.get_response(request)
