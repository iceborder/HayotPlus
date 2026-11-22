from django.urls import path

from rest_framework_simplejwt.views import TokenRefreshView

from .views import AuditView, ConsentDetailView, ConsentListView, OtpRequestView, OtpVerifyView, ProfileView


urlpatterns = [
    path("auth/otp/request/", OtpRequestView.as_view(), name="access-otp-request"),
    path("auth/otp/verify/", OtpVerifyView.as_view(), name="access-otp-verify"),
    path("auth/token/refresh/", TokenRefreshView.as_view(), name="access-token-refresh"),
    path("profile/", ProfileView.as_view(), name="access-profile"),
    path("consents/", ConsentListView.as_view(), name="access-consents"),
    path("consents/<int:pk>/", ConsentDetailView.as_view(), name="access-consent-detail"),
    path("audit/", AuditView.as_view(), name="access-audit"),
]
