from django.urls import include, path

from . import views
from .http import problem_response

urlpatterns = [
    path("", views.diary),
    path("assets/<str:name>", views.asset),
    path("api/v1/demo/session/", views.demo_session),
    path("api/v1/login/", views.session_login),
    path("api/v1/logout/", views.session_logout),
    path("api/v1/", include("access.urls")),
    path("api/v1/", include("health.urls")),
    path("api/v1/", include("environment.urls")),
]

handler400 = lambda request, exception: problem_response(400)
handler403 = lambda request, exception: problem_response(403)
handler404 = lambda request, exception: problem_response(404)
handler500 = lambda request: problem_response(500)
