from django.urls import path

from .broadcasts import (
    BroadcastDecisionView, BroadcastFeedbackView, BroadcastHistoryView, OperatorBroadcastsView, PublishedBroadcastsView,
)
from .views import PreferenceView, ReminderPresentationView, ReminderView


urlpatterns = [
    path("notifications/preferences/", PreferenceView.as_view()),
    path("notifications/appointment-reminders/", ReminderView.as_view()),
    path("notifications/appointment-reminders/<uuid:pk>/presented/", ReminderPresentationView.as_view()),
    path("notifications/broadcasts/", PublishedBroadcastsView.as_view()),
    path("notifications/broadcast-history/", BroadcastHistoryView.as_view()),
    path("notifications/broadcast-history/<int:pk>/feedback/", BroadcastFeedbackView.as_view()),
    path("ops/broadcasts/", OperatorBroadcastsView.as_view()),
    path("ops/broadcasts/<int:pk>/approve/", BroadcastDecisionView.as_view()),
]
