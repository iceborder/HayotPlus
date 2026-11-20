from django.urls import re_path

from . import views


urlpatterns = [
    re_path(r"^air/current/?$", views.air_current, name="air-current"),
    re_path(r"^advice/digest/?$", views.advice_digest, name="advice-digest"),
]
