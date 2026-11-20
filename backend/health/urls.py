from django.urls import path

from .views import MeasurementDetail, MeasurementHistory, Measurements

urlpatterns = [
    path("health/measurements/", Measurements.as_view(), name="measurement-list"),
    path("health/measurements/<uuid:pk>/", MeasurementDetail.as_view(), name="measurement-detail"),
    path("health/trends/", MeasurementHistory.as_view(), name="measurement-trends"),
]
