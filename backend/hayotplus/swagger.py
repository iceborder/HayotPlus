from pathlib import Path

from django.http import FileResponse
from django.views.decorators.http import require_GET

from .http import problem_response

DIRECTORY = Path(__file__).with_name("swagger_ui")
ASSETS = {
    "swagger-ui.css": "text/css",
    "swagger-ui-bundle.js": "text/javascript",
    "initialize.js": "text/javascript",
}


@require_GET
def index(request):
    return FileResponse((DIRECTORY / "index.html").open("rb"), content_type="text/html; charset=utf-8")


@require_GET
def asset(request, name):
    content_type = ASSETS.get(name)
    if content_type is None:
        return problem_response(404)
    return FileResponse((DIRECTORY / name).open("rb"), content_type=content_type)
