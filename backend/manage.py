import os
import secrets
import sys

from django.core.management import execute_from_command_line
from hayotplus.project_env import load_project_env

if __name__ == "__main__":
    load_project_env()
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "hayotplus.settings")
    # These defaults are for the loopback-only synthetic development profile.
    # Explicit environment settings always take precedence.
    os.environ.setdefault("HAYOTPLUS_DB", "sqlite-demo")
    os.environ.setdefault("HAYOTPLUS_SECRET_KEY", secrets.token_urlsafe(64))
    execute_from_command_line(sys.argv)
