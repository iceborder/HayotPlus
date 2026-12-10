"""Retired booking routes for historical tests and the isolated recovery drill."""

from django.urls import include, path

from hayotplus.urls import handler400, handler403, handler404, handler500
from hayotplus.urls import urlpatterns as active_patterns
from notifications.views import ReminderPresentationView, ReminderView


urlpatterns = [
    *active_patterns,
    path("api/v1/", include("appointments.urls")),
    path("api/v1/notifications/appointment-reminders/", ReminderView.as_view()),
    path("api/v1/notifications/appointment-reminders/<uuid:pk>/presented/", ReminderPresentationView.as_view()),
]
