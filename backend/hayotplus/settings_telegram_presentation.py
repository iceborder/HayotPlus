"""HTTPS presentation with Telegram accounts and an isolated database."""

import os
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured

from .settings_presentation import *  # noqa: F403


ROOT_URLCONF = "hayotplus.telegram_presentation_urls"
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]
if not PRESENTATION_HOST:
    raise ImproperlyConfigured('Set HAYOTPLUS_PUBLIC_HOST for the HTTPS presentation.')
TELEGRAM_PRESENTATION_DIST = (
    BASE_DIR.parent / Path(os.environ.get('HAYOTPLUS_PRESENTATION_WEB_ROOT', 'clients/web/dist'))
).resolve()
if not (TELEGRAM_PRESENTATION_DIST / "index.html").is_file():
    raise ImproperlyConfigured("A web build is required for the HTTPS presentation.")
