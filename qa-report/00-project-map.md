# Карта HayotPlus

Windows, 11.12.2026. Проверялся снимок 66e7447 с локальными изменениями, впоследствии зафиксированными в 285aa4b. Node 24.16.0, Python 3.13.5, Django 5.2.19, DRF 3.18.3. React 19.3.1, Vite 8.4.1, Django 5.2, DRF, Django ORM, PostgreSQL / учебная SQLite. SPA с локальным Node-прокси. Telegram Mini App, Telegram-регистрация, сессии, JWT и TOTP сотрудников. Внешние модели Open-Meteo/CAMS и NOAA. Управление зависимостями npm ci и uv sync --locked.

## Веб

- `/` → Home
- `/air` → Air
- `/today` → Today
- `/geomagnetic` → Geomagnetic
- `/sos` → SOS
- `/alerts` → Alerts
- `/help` → Guide
- `/air/sources` → Guide
- `/accessibility` → Guide
- `/register` → AuthPage
- `/login` → AuthPage

Сегодня / погода / воздух → модели и локальные демонстрационные API. Регистрация → access.web_registration_urls → Django auth и модели access. SOS → клиент и service worker. appointments.urls — отдельный тестовый профиль, D-60. Старые адреса /account, /account/accessibility, /appointments, /doctors обрабатывает routes.js.

## hayotplus.urls

- `/` → `views.session_bootstrap` (backend/hayotplus/urls.py:9)
- `/docs/` → `swagger.index` (backend/hayotplus/urls.py:10)
- `/docs/<str:name>` → `swagger.asset` (backend/hayotplus/urls.py:11)
- `/assets/<str:name>` → `views.asset` (backend/hayotplus/urls.py:12)
- `/api/v1/demo/session/` → `views.demo_session` (backend/hayotplus/urls.py:13)
- `/api/v1/demo/register/` → `views.demo_register` (backend/hayotplus/urls.py:14)
- `/api/v1/demo/weather/` → `weather.weather_preview` (backend/hayotplus/urls.py:15)
- `/api/v1/login/` → `views.session_login` (backend/hayotplus/urls.py:16)
- `/api/v1/logout/` → `views.session_logout` (backend/hayotplus/urls.py:17)
- `/api/v1/reports/health/` → `reports.health_report` (backend/hayotplus/urls.py:18)
- `/api/v1/health/symptoms/` → `SymptomView.as_view()` (backend/hayotplus/urls.py:19)
- `/api/v1/health/timeline/` → `TimelineView.as_view()` (backend/hayotplus/urls.py:20)
- `/api/v1/profile/medical/` → `MedicalProfileView.as_view()` (backend/hayotplus/urls.py:21)
- `/api/v1/admin/sources/` → `sources.SourceStatusView.as_view()` (backend/hayotplus/urls.py:22)
- `/api/v1/auth/web-registration/` → `web_registration` (backend/access/web_registration_urls.py:7)
- `/api/v1/auth/web-registration/verify/` → `registration_action` (backend/access/web_registration_urls.py:8)
- `/api/v1/auth/web-registration/complete/` → `registration_action` (backend/access/web_registration_urls.py:9)
- `/api/v1/auth/web-registration/cancel/` → `registration_action` (backend/access/web_registration_urls.py:10)
- `/api/v1/auth/phone/session/` → `phone_login` (backend/access/web_registration_urls.py:11)
- `/api/v1/auth/otp/request/` → `OtpRequestView.as_view()` (backend/access/urls.py:14)
- `/api/v1/auth/otp/verify/` → `OtpVerifyView.as_view()` (backend/access/urls.py:15)
- `/api/v1/auth/otp/session/` → `OtpSessionView.as_view()` (backend/access/urls.py:16)
- `/api/v1/auth/telegram/session/` → `telegram_session` (backend/access/urls.py:17)
- `/api/v1/auth/token/refresh/` → `LocalRefreshView.as_view()` (backend/access/urls.py:18)
- `/api/v1/auth/token/revoke/` → `RevokeRefreshView.as_view()` (backend/access/urls.py:19)
- `/api/v1/profile/` → `ProfileView.as_view()` (backend/access/urls.py:20)
- `/api/v1/profile/places/` → `PlacesView.as_view()` (backend/access/urls.py:21)
- `/api/v1/consents/` → `ConsentListView.as_view()` (backend/access/urls.py:22)
- `/api/v1/consents/<int:pk>/` → `ConsentDetailView.as_view()` (backend/access/urls.py:23)
- `/api/v1/audit/` → `AuditView.as_view()` (backend/access/urls.py:24)
- `/api/v1/sos/` → `SosView.as_view()` (backend/access/urls.py:25)
- `/api/v1/health/measurements/` → `Measurements.as_view()` (backend/health/urls.py:6)
- `/api/v1/health/measurements/<uuid:pk>/` → `MeasurementDetail.as_view()` (backend/health/urls.py:7)
- `/api/v1/health/trends/` → `MeasurementHistory.as_view()` (backend/health/urls.py:8)
- `/api/v1/air/current/` → `views.air_current` (backend/environment/urls.py:7)
- `/api/v1/advice/digest/` → `views.advice_digest` (backend/environment/urls.py:8)
- `/api/v1/notifications/preferences/` → `PreferenceView.as_view()` (backend/notifications/urls.py:10)
- `/api/v1/notifications/broadcasts/` → `PublishedBroadcastsView.as_view()` (backend/notifications/urls.py:11)
- `/api/v1/notifications/broadcast-history/` → `BroadcastHistoryView.as_view()` (backend/notifications/urls.py:12)
- `/api/v1/notifications/broadcast-history/<int:pk>/feedback/` → `BroadcastFeedbackView.as_view()` (backend/notifications/urls.py:13)
- `/api/v1/ops/broadcasts/` → `OperatorBroadcastsView.as_view()` (backend/notifications/urls.py:14)
- `/api/v1/ops/broadcasts/<int:pk>/approve/` → `BroadcastDecisionView.as_view()` (backend/notifications/urls.py:15)

## hayotplus.presentation_urls

- `/` → `status` (backend/hayotplus/presentation_urls.py:23)
- `/healthz` → `status` (backend/hayotplus/presentation_urls.py:23)
- `/api/v1/presentation/` → `status` (backend/hayotplus/presentation_urls.py:23)

## hayotplus.telegram_presentation_urls

- `/healthz` → `status` (backend/hayotplus/telegram_presentation_urls.py:91)
- `/api/v1/presentation/` → `status` (backend/hayotplus/telegram_presentation_urls.py:92)
- `/session-bootstrap` → `bootstrap` (backend/hayotplus/telegram_presentation_urls.py:93)
- `/api/v1/auth/telegram/session/` → `telegram_session` (backend/hayotplus/telegram_presentation_urls.py:94)
- `/api/v1/auth/web-registration/telegram-webhook/` → `telegram_registration_webhook` (backend/hayotplus/telegram_presentation_urls.py:95)
- `/api/v1/auth/web-registration/` → `web_registration` (backend/access/web_registration_urls.py:7)
- `/api/v1/auth/web-registration/verify/` → `registration_action` (backend/access/web_registration_urls.py:8)
- `/api/v1/auth/web-registration/complete/` → `registration_action` (backend/access/web_registration_urls.py:9)
- `/api/v1/auth/web-registration/cancel/` → `registration_action` (backend/access/web_registration_urls.py:10)
- `/api/v1/auth/phone/session/` → `phone_login` (backend/access/web_registration_urls.py:11)
- `/api/v1/logout/` → `session_logout` (backend/hayotplus/telegram_presentation_urls.py:97)
- `/assets/<str:asset>` → `web` (backend/hayotplus/telegram_presentation_urls.py:98)
- `/sos-worker.js` → `web` (backend/hayotplus/telegram_presentation_urls.py:99)
- `/^(?!(?:api|assets)(?:/|$))[^.]*$` → `web` (backend/hayotplus/telegram_presentation_urls.py:100)

## appointments.urls

- `/api/v1/doctors` → `DoctorListView.as_view()` (backend/appointments/urls.py:12)
- `/api/v1/doctors/<int:pk>/slots/` → `DoctorSlotsView.as_view()` (backend/appointments/urls.py:13)
- `/api/v1/slots/<int:pk>/hold/` → `HoldView.as_view()` (backend/appointments/urls.py:14)
- `/api/v1/appointments/` → `AppointmentListView.as_view()` (backend/appointments/urls.py:15)
- `/api/v1/appointments/<uuid:pk>/` → `AppointmentDetailView.as_view()` (backend/appointments/urls.py:16)
- `/api/v1/appointments/<uuid:pk>/reschedule-offers/` → `RescheduleOfferView.as_view()` (backend/appointments/urls.py:17)
- `/api/v1/appointments/<uuid:pk>/reschedule-offers/<uuid:offer_id>/` → `RescheduleDecisionView.as_view()` (backend/appointments/urls.py:18)
- `/api/v1/clinic/slots/` → `ClinicSlotView.as_view()` (backend/appointments/urls.py:19)
- `/api/v1/clinic/slots/<int:pk>/` → `ClinicSlotStatusView.as_view()` (backend/appointments/urls.py:20)
- `/api/v1/clinic/appointments/` → `ClinicAppointmentView.as_view()` (backend/appointments/urls.py:21)
- `/api/v1/clinic/appointments/lookup/` → `ClinicAppointmentLookupView.as_view()` (backend/appointments/urls.py:22)
- `/api/v1/admin/catalog/` → `CatalogReviewView.as_view()` (backend/appointments/urls.py:23)
- `/api/v1/admin/catalog/<str:kind>/` → `CatalogDraftView.as_view()` (backend/appointments/urls.py:24)
- `/api/v1/admin/catalog/<str:kind>/<int:pk>/` → `CatalogDecisionView.as_view()` (backend/appointments/urls.py:25)

- `/api/v1/notifications/appointment-reminders/` → ReminderView (backend/appointments/test_urls.py)
- `/api/v1/notifications/appointment-reminders/<uuid:pk>/presented/` → ReminderPresentationView (тот же тестовый профиль)

## Путь данных в проверенных сценариях

| Страница или клиент | Вызов → обработчик → хранилище |
|---|---|
| Все страницы, кроме прямого открытия SOS | app.js → /session-bootstrap → views.session_bootstrap или telegram_presentation_urls.bootstrap → django_session, auth_user |
| Главная, Воздух, Сегодня | home-environment.js → Open-Meteo и CAMS → клиентское состояние. Выбранный район хранится в localStorage. Локальный демонстрационный API воздуха читает environment_demoairobservation. |
| Магнитные бури | Geomagnetic → geomagnetic-data.js → NOAA SWPC → клиентское состояние |
| Вход и регистрация | AuthPage → PhoneAuthForm → sessionApi → access.web_registration → access_webregistration, access_phoneidentity, auth_user, django_session, access_auditevent. Telegram → registration_webhook / registration_bot → access_registrationbotupdate |
| Предупреждения | Alerts → профиль районов и notifications → access_patientplaces, notifications_preference, notifications_broadcast, notifications_broadcastfeedback |
| SOS и учебная тренировка | Emergency / app.js → локальный таймер, отмена и tel:112. После первого открытия service worker использует Cache Storage. Серверный журнал SOS → access_sosevent |
| Справка, источники, доступность | GuidePage → настройки браузера и локальное хранилище |
| Клинические API без страницы в текущей SPA | health.views → проверка прав и consent → health_measurement, access_consentgrant, access_auditevent. journal.views → journal_symptom, journal_medicalprofile |
| Исторический модуль записи | appointments.views → appointments_slot, appointments_appointment, appointments_confirmation, appointments_rescheduleoffer. Маршруты подключены только в appointments.test_urls |

Состав таблиц после миграций приведён в конце logs/api.txt. Профили используют разные URLconf. 42 записи основного профиля включают 38 API и четыре служебных пути. Профиль appointments.test_urls добавляет 16 путей к основным 42. Мобильный клиент не имеет отдельного исполняемого приложения в этом срезе.
