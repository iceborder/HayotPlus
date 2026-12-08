"""Release blockers that must not be hidden by a green local test run."""
from django.conf import settings
from django.core.checks import Error, Tags, register


@register(Tags.security, deploy=True)
def local_release_boundaries(app_configs, **kwargs):
    errors = []
    if "hayotplus.http.LocalDemoMiddleware" in settings.MIDDLEWARE:
        errors.append(Error(
            "The local synthetic application is not a patient deployment profile.",
            hint="Complete docs/RELEASE_READINESS.md before provisioning a separate deployment profile.",
            id="hayotplus.E001",
        ))
    if settings.HAYOTPLUS_SMS_BACKEND == "fake":
        errors.append(Error(
            "The fake SMS transport cannot authenticate real patients.",
            hint="Integrate and verify the approved SMS provider; never expose the test outbox.",
            id="hayotplus.E002",
        ))
    return errors
