# План проверки

- ⏳ `/`
- ⏳ `/air`
- ⏳ `/today`
- ⏳ `/geomagnetic`
- ⏳ `/sos`
- ⏳ `/alerts`
- ⏳ `/help`
- ⏳ `/air/sources`
- ⏳ `/accessibility`
- ⏳ `/register`
- ⏳ `/login`
## hayotplus.urls

- ⏳ `/`
- ⏳ `/docs/`
- ⏳ `/docs/<str:name>`
- ⏳ `/assets/<str:name>`
- ⏳ `/api/v1/demo/session/`
- ⏳ `/api/v1/demo/register/`
- ⏳ `/api/v1/demo/weather/`
- ⏳ `/api/v1/login/`
- ⏳ `/api/v1/logout/`
- ⏳ `/api/v1/reports/health/`
- ⏳ `/api/v1/health/symptoms/`
- ⏳ `/api/v1/health/timeline/`
- ⏳ `/api/v1/profile/medical/`
- ⏳ `/api/v1/admin/sources/`
- ⏳ `/api/v1/auth/web-registration/`
- ⏳ `/api/v1/auth/web-registration/verify/`
- ⏳ `/api/v1/auth/web-registration/complete/`
- ⏳ `/api/v1/auth/web-registration/cancel/`
- ⏳ `/api/v1/auth/phone/session/`
- ⏳ `/api/v1/auth/otp/request/`
- ⏳ `/api/v1/auth/otp/verify/`
- ⏳ `/api/v1/auth/otp/session/`
- ⏳ `/api/v1/auth/telegram/session/`
- ⏳ `/api/v1/auth/token/refresh/`
- ⏳ `/api/v1/auth/token/revoke/`
- ⏳ `/api/v1/profile/`
- ⏳ `/api/v1/profile/places/`
- ⏳ `/api/v1/consents/`
- ⏳ `/api/v1/consents/<int:pk>/`
- ⏳ `/api/v1/audit/`
- ⏳ `/api/v1/sos/`
- ⏳ `/api/v1/health/measurements/`
- ⏳ `/api/v1/health/measurements/<uuid:pk>/`
- ⏳ `/api/v1/health/trends/`
- ⏳ `/api/v1/^air/current/?$`
- ⏳ `/api/v1/^advice/digest/?$`
- ⏳ `/api/v1/notifications/preferences/`
- ⏳ `/api/v1/notifications/broadcasts/`
- ⏳ `/api/v1/notifications/broadcast-history/`
- ⏳ `/api/v1/notifications/broadcast-history/<int:pk>/feedback/`
- ⏳ `/api/v1/ops/broadcasts/`
- ⏳ `/api/v1/ops/broadcasts/<int:pk>/approve/`

## hayotplus.presentation_urls

- ⏳ `/`
- ⏳ `/healthz`
- ⏳ `/api/v1/presentation/`

## hayotplus.telegram_presentation_urls

- ⏳ `/healthz`
- ⏳ `/api/v1/presentation/`
- ⏳ `/session-bootstrap`
- ⏳ `/api/v1/auth/telegram/session/`
- ⏳ `/api/v1/auth/web/telegram/webhook/`
- ⏳ `/api/v1/auth/web-registration/`
- ⏳ `/api/v1/auth/web-registration/verify/`
- ⏳ `/api/v1/auth/web-registration/complete/`
- ⏳ `/api/v1/auth/web-registration/cancel/`
- ⏳ `/api/v1/auth/phone/session/`
- ⏳ `/api/v1/logout/`
- ⏳ `/assets/<str:asset>`
- ⏳ `/sos-worker.js`
- ⏳ `/^(?!(?:api|assets)(?:/|$))[^.]*$`

## appointments.urls

- ⏳ `/doctors`
- ⏳ `/doctors/<int:pk>/slots/`
- ⏳ `/slots/<int:pk>/hold/`
- ⏳ `/appointments/`
- ⏳ `/appointments/<uuid:pk>/`
- ⏳ `/appointments/<uuid:pk>/reschedule-offers/`
- ⏳ `/appointments/<uuid:pk>/reschedule-offers/<uuid:offer_id>/`
- ⏳ `/clinic/slots/`
- ⏳ `/clinic/slots/<int:pk>/`
- ⏳ `/clinic/appointments/`
- ⏳ `/clinic/appointments/lookup/`
- ⏳ `/admin/catalog/`
- ⏳ `/admin/catalog/<str:kind>/`
- ⏳ `/admin/catalog/<str:kind>/<int:pk>/`
