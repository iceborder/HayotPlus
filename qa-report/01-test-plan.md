# План и результаты

✅ у страницы означает проверку открытия, рендеринга и геометрии. ⚠️ у серверного маршрута означает гостевой GET с записью статуса в logs/api.txt. Положительные операции проверялись отдельными сценариями и тестами Django. Покрытие всех методов этим значком не заявляется.

- ✅ `/`
- ✅ `/air`
- ✅ `/today`
- ✅ `/geomagnetic`
- ✅ `/sos`
- ✅ `/alerts`
- ✅ `/help`
- ✅ `/air/sources`
- ✅ `/accessibility`
- ✅ `/register`
- ✅ `/login`
## hayotplus.urls

- ⚠️ `/`
- ⚠️ `/docs/`
- ⚠️ `/docs/<str:name>`
- ⚠️ `/assets/<str:name>`
- ⚠️ `/api/v1/demo/session/`
- ⚠️ `/api/v1/demo/register/`
- ⚠️ `/api/v1/demo/weather/`
- ⚠️ `/api/v1/login/`
- ⚠️ `/api/v1/logout/`
- ⚠️ `/api/v1/reports/health/`
- ⚠️ `/api/v1/health/symptoms/`
- ⚠️ `/api/v1/health/timeline/`
- ⚠️ `/api/v1/profile/medical/`
- ⚠️ `/api/v1/admin/sources/`
- ⚠️ `/api/v1/auth/web-registration/`
- ⚠️ `/api/v1/auth/web-registration/verify/`
- ⚠️ `/api/v1/auth/web-registration/complete/`
- ⚠️ `/api/v1/auth/web-registration/cancel/`
- ⚠️ `/api/v1/auth/phone/session/`
- ⚠️ `/api/v1/auth/otp/request/`
- ⚠️ `/api/v1/auth/otp/verify/`
- ⚠️ `/api/v1/auth/otp/session/`
- ⚠️ `/api/v1/auth/telegram/session/`
- ⚠️ `/api/v1/auth/token/refresh/`
- ⚠️ `/api/v1/auth/token/revoke/`
- ⚠️ `/api/v1/profile/`
- ⚠️ `/api/v1/profile/places/`
- ⚠️ `/api/v1/consents/`
- ⚠️ `/api/v1/consents/<int:pk>/`
- ⚠️ `/api/v1/audit/`
- ⚠️ `/api/v1/sos/`
- ⚠️ `/api/v1/health/measurements/`
- ⚠️ `/api/v1/health/measurements/<uuid:pk>/`
- ⚠️ `/api/v1/health/trends/`
- ⚠️ `/api/v1/air/current/`
- ⚠️ `/api/v1/advice/digest/`
- ⚠️ `/api/v1/notifications/preferences/`
- ⚠️ `/api/v1/notifications/broadcasts/`
- ⚠️ `/api/v1/notifications/broadcast-history/`
- ⚠️ `/api/v1/notifications/broadcast-history/<int:pk>/feedback/`
- ⚠️ `/api/v1/ops/broadcasts/`
- ⚠️ `/api/v1/ops/broadcasts/<int:pk>/approve/`

## hayotplus.presentation_urls

- ⚠️ `/`
- ⚠️ `/healthz`
- ⚠️ `/api/v1/presentation/`

## hayotplus.telegram_presentation_urls

- ⚠️ `/healthz`
- ⚠️ `/api/v1/presentation/`
- ⚠️ `/session-bootstrap`
- ⚠️ `/api/v1/auth/telegram/session/`
- ⚠️ `/api/v1/auth/web-registration/telegram-webhook/`
- ⚠️ `/api/v1/auth/web-registration/`
- ⚠️ `/api/v1/auth/web-registration/verify/`
- ⚠️ `/api/v1/auth/web-registration/complete/`
- ⚠️ `/api/v1/auth/web-registration/cancel/`
- ⚠️ `/api/v1/auth/phone/session/`
- ⚠️ `/api/v1/logout/`
- ⚠️ `/assets/<str:asset>`
- ⚠️ `/sos-worker.js`
- ⚠️ `/^(?!(?:api|assets)(?:/|$))[^.]*$`

## appointments.urls

- ⚠️ `/api/v1/doctors`
- ⚠️ `/api/v1/doctors/<int:pk>/slots/`
- ⚠️ `/api/v1/slots/<int:pk>/hold/`
- ⚠️ `/api/v1/appointments/`
- ⚠️ `/api/v1/appointments/<uuid:pk>/`
- ⚠️ `/api/v1/appointments/<uuid:pk>/reschedule-offers/`
- ⚠️ `/api/v1/appointments/<uuid:pk>/reschedule-offers/<uuid:offer_id>/`
- ⚠️ `/api/v1/clinic/slots/`
- ⚠️ `/api/v1/clinic/slots/<int:pk>/`
- ⚠️ `/api/v1/clinic/appointments/`
- ⚠️ `/api/v1/clinic/appointments/lookup/`
- ⚠️ `/api/v1/admin/catalog/`
- ⚠️ `/api/v1/admin/catalog/<str:kind>/`
- ⚠️ `/api/v1/admin/catalog/<str:kind>/<int:pk>/`

- ⚠️ `/api/v1/notifications/appointment-reminders/` → ReminderView (backend/appointments/test_urls.py)
- ⚠️ `/api/v1/notifications/appointment-reminders/<uuid:pk>/presented/` → ReminderPresentationView (тот же тестовый профиль)

## Проверки по этапам

| Этап | Статус и свидетельство |
|---|---|
| 0. Инвентаризация | ✅ Три активных URLconf и отдельный исторический тестовый профиль. Карта содержит URL, обработчики и таблицы. |
| 1. Окружение | ✅ Чистая SQLite, миграции, откат четырёх миграций notifications, повторное применение и seed_demo_air. PostgreSQL 18 в отдельном временном кластере. Веб-сборка и оба локальных процесса. Docker Compose ⏭️ — манифест отсутствует. |
| 2. Тесты и статический анализ | ❌ Ruff и mypy выдают диагностику, см. 03-summary.md. ✅ Django, Node, self-test бота, валидатор OpenAPI, история Git по ограниченному словарю сигнатур, npm audit и uv audit. JS/TS-линтер проекта ⏭️ — в package.json отсутствует команда. |
| 3. API и БД | ⚠️ Гостевой запрос к каждому шаблону, повторная регистрация/вход, штатные тесты сессий, consent, идемпотентности, конкурентных операций, таймаутов, вебхука. Контрольная точка PostgreSQL успешно восстановлена. Матрица каждого поля × метода × роли, планы запросов и длительный профиль памяти остались неполными. |
| 4. Интерфейс | ✅ BUG-001, 002, 003, 005, 006 закрыты локальной перепроверкой. ✅ Прямое открытие 11 страниц в Chromium, Firefox и WebKit. 99 замеров геометрии, 44 сочетания страница/локаль на 320 px при 200%, axe WCAG A/AA (включая 2.1) на 11 русскоязычных страницах. Lighthouse на трёх страницах. Скриншоты, видео и сетевые статусы в приложениях. |
| 5. Сбои и повторные действия | ⚠️ Смоделированы 503 внешних источников, потеря сети после установки worker, отсутствие JavaScript, отмена SOS, ошибочный пароль, вход из второй вкладки. Не выполнен перебор каждой формы; внешние платежи и провайдеры не вызывались. |
| 6. Инфраструктура | ⚠️ Локальный PITR, CI-конфигурация, конфигурация HTTPS/CSRF, локальные проверки зависимостей. Проверка опубликованного сервера и удалённые CI-запуски вне локального периметра. |
| 7–9. Исправления, приоритеты, повторный прогон | ✅ Все шесть исправлений, карточки находок и итоговая сводка. Отдельно указаны нестабильные наблюдения и ограничения. |

Дополнительный прогон подтвердил автозапуск видео на обеих страницах авторизации. Результаты четырёх исправлений и видео находятся в logs/four-*.

### Открытые проверки

⏭️ Реальные устройства, ручное прослушивание через скринридер, менеджеры паролей и автозаполнение, естественный INP и длительные утечки — соответствующие устройства, пользовательские сеансы и продолжительный профиль не входили в фактический прогон. ⏭️ Внешние ссылки не обходились по сети по условию локальной проверки. ⏭️ Восстановление пароля — отдельного маршрута в данном срезе нет. Бронирование и оплата исключены из действующего MVP решением D-60. ⚠️ Защита проверена по коду и штатным регрессионным тестам; активное воспроизведение атак не проводилось. Полный ручной обход всех сочетаний контролов и всех разветвлений API остаётся открытым.
