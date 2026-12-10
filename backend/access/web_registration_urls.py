from django.urls import path

from .web_registration import phone_login, registration_action, web_registration


urlpatterns = [
    path('auth/web-registration/', web_registration),
    path('auth/web-registration/verify/', registration_action, {'action': 'verify'}),
    path('auth/web-registration/complete/', registration_action, {'action': 'complete'}),
    path('auth/web-registration/cancel/', registration_action, {'action': 'cancel'}),
    path('auth/phone/session/', phone_login),
]
