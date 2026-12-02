from django.urls import include, path

from journal.views import MedicalProfileView, SymptomView, TimelineView

from . import reports, sources, swagger, views, weather
from .http import problem_response

urlpatterns = [
    path("", views.session_bootstrap),
    path("docs/", swagger.index, name="swagger-ui"),
    path("docs/<str:name>", swagger.asset),
    path("assets/<str:name>", views.asset),
    path("api/v1/demo/session/", views.demo_session),
    path("api/v1/demo/register/", views.demo_register),
    path("api/v1/demo/weather/", weather.weather_preview),
    path("api/v1/login/", views.session_login),
    path("api/v1/logout/", views.session_logout),
    path("api/v1/reports/health/", reports.health_report),
    path("api/v1/health/symptoms/", SymptomView.as_view()),
    path("api/v1/health/timeline/", TimelineView.as_view()),
    path("api/v1/profile/medical/", MedicalProfileView.as_view()),
    path("api/v1/admin/sources/", sources.SourceStatusView.as_view()),
    path("api/v1/", include("access.urls")),
    path("api/v1/", include("health.urls")),
    path("api/v1/", include("environment.urls")),
    path("api/v1/", include("appointments.urls")),
    path("api/v1/", include("notifications.urls")),
]

handler400 = lambda request, exception: problem_response(400)
handler403 = lambda request, exception: problem_response(403)
handler404 = lambda request, exception: problem_response(404)
handler500 = lambda request: problem_response(500)
