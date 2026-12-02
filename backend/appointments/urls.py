from django.urls import path

from .catalog import CatalogDecisionView, CatalogDraftView, CatalogReviewView
from .views import (
    AppointmentDetailView, AppointmentListView, ClinicAppointmentLookupView, ClinicAppointmentView,
    ClinicSlotStatusView, ClinicSlotView, DoctorListView, DoctorSlotsView, HoldView,
    RescheduleDecisionView, RescheduleOfferView,
)


urlpatterns = [
    path("doctors", DoctorListView.as_view()),
    path("doctors/<int:pk>/slots/", DoctorSlotsView.as_view()),
    path("slots/<int:pk>/hold/", HoldView.as_view()),
    path("appointments/", AppointmentListView.as_view()),
    path("appointments/<uuid:pk>/", AppointmentDetailView.as_view()),
    path("appointments/<uuid:pk>/reschedule-offers/", RescheduleOfferView.as_view()),
    path("appointments/<uuid:pk>/reschedule-offers/<uuid:offer_id>/", RescheduleDecisionView.as_view()),
    path("clinic/slots/", ClinicSlotView.as_view()),
    path("clinic/slots/<int:pk>/", ClinicSlotStatusView.as_view()),
    path("clinic/appointments/", ClinicAppointmentView.as_view()),
    path("clinic/appointments/lookup/", ClinicAppointmentLookupView.as_view()),
    path("admin/catalog/", CatalogReviewView.as_view()),
    path("admin/catalog/<str:kind>/", CatalogDraftView.as_view()),
    path("admin/catalog/<str:kind>/<int:pk>/", CatalogDecisionView.as_view()),
]
