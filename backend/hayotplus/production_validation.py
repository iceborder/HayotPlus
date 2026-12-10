"""Validation for a future deployment profile, not a launch approval."""
from pathlib import Path
from urllib.parse import urlsplit

from django.core.exceptions import ImproperlyConfigured


def validate_production_environment(env):
    def require(name):
        value = env.get(name, "").strip()
        if not value:
            raise ImproperlyConfigured(f"{name} is required for production.")
        return value

    secret = require("HAYOTPLUS_SECRET_KEY")
    if len(secret.encode("utf-8")) < 32:
        raise ImproperlyConfigured("HAYOTPLUS_SECRET_KEY must contain at least 32 bytes.")
    hosts = [item.strip() for item in require("HAYOTPLUS_ALLOWED_HOSTS").split(",")]
    if any(not host or host == "*" or "://" in host or "/" in host for host in hosts):
        raise ImproperlyConfigured("Production hosts must be explicit hostnames.")
    origins = [item.strip() for item in require("HAYOTPLUS_CSRF_TRUSTED_ORIGINS").split(",")]
    for origin in origins:
        parts = urlsplit(origin)
        if parts.scheme != "https" or not parts.hostname or "*" in origin or parts.username or parts.password or parts.path or parts.query or parts.fragment:
            raise ImproperlyConfigured("CSRF trusted origins must be explicit HTTPS origins.")
    for name in ("PGDATABASE", "PGUSER", "PGPASSWORD", "PGHOST", "PGPORT"):
        require(name)
    try:
        port = int(env["PGPORT"])
    except ValueError:
        raise ImproperlyConfigured("PGPORT must be a valid port.") from None
    if not 1 <= port <= 65535:
        raise ImproperlyConfigured("PGPORT must be a valid port.")
    if require("PGSSLMODE") != "verify-full":
        raise ImproperlyConfigured("PGSSLMODE must be verify-full.")
    if not Path(require("PGSSLROOTCERT")).is_file():
        raise ImproperlyConfigured("PGSSLROOTCERT must be an existing CA certificate file.")
    if require("HAYOTPLUS_SMS_BACKEND").lower() == "fake":
        raise ImproperlyConfigured("Fake SMS is forbidden in production.")
