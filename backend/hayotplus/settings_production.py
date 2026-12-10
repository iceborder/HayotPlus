"""Reserved production profile; intentionally unavailable until launch blockers close."""
import os

from django.core.exceptions import ImproperlyConfigured
from .production_validation import validate_production_environment

validate_production_environment(os.environ)
raise ImproperlyConfigured(
    "Patient deployment is disabled: approved SMS and production security "
    "controls have not been implemented and verified (AUD-02)."
)
