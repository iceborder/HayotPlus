from django.urls import path

from .views import AuditView, ConsentDetailView, ConsentListView, ProfileView


urlpatterns = [
    path("profile/", ProfileView.as_view(), name="access-profile"),
    path("consents/", ConsentListView.as_view(), name="access-consents"),
    path("consents/<int:pk>/", ConsentDetailView.as_view(), name="access-consent-detail"),
    path("audit/", AuditView.as_view(), name="access-audit"),
]
