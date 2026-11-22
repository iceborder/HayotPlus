# backend

Локальный синтетический Django/DRF backend. Следовать корневым `AGENTS.md`, полному ТЗ и `docs/START_PLAN.md`. Это не production-конфигурация: SMS только fake, шифрование/KMS, staff 2FA, JWT logout/revocation и production hosting не реализованы.

Из корня репозитория:

```powershell
uv sync --project backend --locked
$env:HAYOTPLUS_SECRET_KEY = "локальный-случайный-ключ-не-короче-32-байт"
$env:HAYOTPLUS_DB = "sqlite-demo"
backend\.venv\Scripts\python.exe backend\manage.py migrate
backend\.venv\Scripts\python.exe backend\demo.py
```

OTP-сценарий: `POST /api/v1/auth/otp/request/` создаёт challenge и кладёт код только во внутренний fake-adapter outbox, поэтому код доступен автоматическим тестам, но не API-клиенту. `POST /api/v1/auth/otp/verify/` одноразово погашает код и возвращает Bearer access/refresh JWT. Для ручного пользовательского сценария нужен отдельный безопасный dev-инструмент или реальный согласованный SMS provider; код намеренно не выводится в консоль.

Проверки:

```powershell
backend\.venv\Scripts\python.exe backend\manage.py check
backend\.venv\Scripts\python.exe backend\manage.py makemigrations --check --dry-run
backend\.venv\Scripts\python.exe backend\manage.py test access health environment hayotplus
backend\.venv\Scripts\python.exe infra\verify_postgres.py
```

