# backend

Локальный синтетический Django/DRF backend. Следовать корневым `AGENTS.md`, полному ТЗ и `docs/START_PLAN.md`. Работает на loopback. Реальная доставка SMS, production hosting, KMS и шифрование медицинских записей остаются открыты.

Из корня репозитория:

```powershell
uv sync --project backend --locked
$env:HAYOTPLUS_SECRET_KEY = "локальный-случайный-ключ-не-короче-32-байт"
$env:HAYOTPLUS_DB = "sqlite-demo"
backend\.venv\Scripts\python.exe backend\manage.py migrate
backend\.venv\Scripts\python.exe backend\demo.py
```

Для обычного локального запуска после установки зависимостей откройте каталог `backend`, активируйте виртуальное окружение и выполните:

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python manage.py migrate
python manage.py runserver
```

Миграцию достаточно выполнить при первом запуске и после изменений схемы. Swagger UI откроется на `http://127.0.0.1:8000/docs/`. Без переменных окружения используется синтетическая SQLite и временный случайный ключ: после перезапуска прежние сессии могут перестать действовать. Для постоянного локального ключа можно явно задать `HAYOTPLUS_SECRET_KEY`; рабочая конфигурация требует отдельной подготовки.

OTP-сценарий: `POST /api/v1/auth/otp/request/` создаёт challenge, а fake-адаптер хранит код во внутреннем outbox для тестов. Тот же challenge можно одноразово погасить через `POST /api/v1/auth/otp/verify/` для Bearer access/refresh JWT или через `POST /api/v1/auth/otp/session/` для браузерной сессии с CSRF. `POST /api/v1/auth/token/revoke/` отзывает refresh по JTI. Выданный access действует до своего истечения (до 15 минут).

Для локального входа сотрудника заведите отдельного пользователя с паролем и ровно одной группой `doctor`, `clinic`, `operator` или `catalog-admin`. Перед запуском укажите `HAYOTPLUS_STAFF_TOTP` как JSON-словарь из имён пользователей и их уникальных 32-символьных ключей Base32. Ключ генерируется `pyotp.random_base32()` и вводится в приложение-аутентификатор. Храните его вне репозитория. У каталожного модератора и оператора нет автоматического доступа к измерениям. Порядок production-выдачи, ротации и восстановления ключей требует согласования.

Оператор с доступом к серверной консоли может выдать существующему сотруднику расписание выбранной клиники и отозвать этот доступ. Команды выполняются из корня с настройками нужной базы. Подставьте идентификатор из списка и имя сотрудника.

```powershell
backend\.venv\Scripts\python.exe backend\manage.py clinic_staff list
backend\.venv\Scripts\python.exe backend\manage.py clinic_staff grant 42 example-clinic-staff
backend\.venv\Scripts\python.exe backend\manage.py clinic_staff list --username example-clinic-staff
backend\.venv\Scripts\python.exe backend\manage.py clinic_staff revoke 42 example-clinic-staff
```

Выдача доступна активному аккаунту с группой `clinic`. Доступ к слотам вступает в силу после действующих подтверждений клиники и врача. Повтор команды возвращает текущее состояние. Изменения фиксируются в аудите как системные действия.

Swagger UI для локальной работы с API: `http://127.0.0.1:8042/docs/` после запуска сервера; схема доступна по `/assets/openapi.yaml`.

Проверки:

```powershell
backend\.venv\Scripts\python.exe backend\manage.py check
backend\.venv\Scripts\python.exe backend\manage.py makemigrations --check --dry-run
uv run --directory backend --locked python manage.py test --noinput
backend\.venv\Scripts\python.exe infra\verify_postgres.py
```

