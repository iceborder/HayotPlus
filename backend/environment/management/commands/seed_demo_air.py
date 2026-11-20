from datetime import datetime, timezone
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction

from environment.air import DEMO_DISTRICT, DEMO_SOURCE, DEMO_STATION
from environment.models import DemoAirObservation


class Command(BaseCommand):
    help = "Load two historical, synthetic PM2.5 observations for the local demo."

    @transaction.atomic
    def handle(self, *args, **options):
        created = 0
        for hour, value in ((4, "16.0"), (5, "18.5")):
            _, inserted = DemoAirObservation.objects.get_or_create(
                district=DEMO_DISTRICT,
                station=DEMO_STATION,
                source=DEMO_SOURCE,
                observed_at=datetime(2025, 11, 17, hour, tzinfo=timezone.utc),
                defaults={
                    "quality": "synthetic",
                    "unit": "µg/m³",
                    "averaging_minutes": 60,
                    "value": Decimal(value),
                },
            )
            created += int(inserted)
        self.stdout.write(f"Synthetic observations inserted: {created}")
