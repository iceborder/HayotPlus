from django.urls import path

from .refresh import LocalRefreshView, RevokeRefreshView
from .sos import SosView
from .views import (
    AuditView, ConsentDetailView, ConsentListView, OtpRequestView, OtpSessionView, OtpVerifyView,
    PlacesView, ProfileView,
)


urlpatterns = [
    path("auth/otp/request/", OtpRequestView.as_view(), name="access-otp-request"),
    path("auth/otp/verify/", OtpVerifyView.as_view(), name="access-otp-verify"),
    path("auth/otp/session/", OtpSessionView.as_view(), name="access-otp-session"),
    path("auth/token/refresh/", LocalRefreshView.as_view(), name="access-token-refresh"),
    path("auth/token/revoke/", RevokeRefreshView.as_view(), name="access-token-revoke"),
    path("profile/", ProfileView.as_view(), name="access-profile"),
    path("profile/places/", PlacesView.as_view(), name="access-places"),
    path("consents/", ConsentListView.as_view(), name="access-consents"),
    path("consents/<int:pk>/", ConsentDetailView.as_view(), name="access-consent-detail"),
    path("audit/", AuditView.as_view(), name="access-audit"),
    path("sos/", SosView.as_view(), name="access-sos"),
]
