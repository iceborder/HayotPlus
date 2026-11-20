from django.db import models


class DemoAirObservation(models.Model):
    """An hourly PM2.5 fixture. Real station data belongs in a licensed adapter."""

    district = models.CharField(max_length=64)
    station = models.CharField(max_length=64)
    source = models.CharField(max_length=64)
    quality = models.CharField(max_length=24)
    observed_at = models.DateTimeField()
    value = models.DecimalField(max_digits=8, decimal_places=1)
    unit = models.CharField(max_length=16)
    averaging_minutes = models.PositiveSmallIntegerField()

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=("district", "source", "station", "observed_at"),
                name="env_unique_demo_sample",
            ),
            models.CheckConstraint(
                condition=models.Q(value__gte=0, averaging_minutes__gt=0),
                name="env_valid_demo_sample",
            ),
        ]
