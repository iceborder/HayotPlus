from datetime import datetime, time, timedelta

from django.core.management.base import BaseCommand, CommandError
from django.db import connection, transaction
from django.utils import timezone

from appointments.models import Clinic, DistrictReference, Doctor, Slot
from appointments.search import TASHKENT


class Command(BaseCommand):
    help = "Add fictional clinics and available slots to the local SQLite demo."

    @transaction.atomic
    def handle(self, *args, **options):
        if connection.vendor != "sqlite":
            raise CommandError("Synthetic appointments may be seeded only into the local SQLite demo.")
        points = [
            ("yunusobod", "Yunusobod", "41.367100", "69.288100", [
                ("N. Demo", "primary", ["uz-Latn", "uz-Cyrl", "ru"], 85000),
                ("M. Demo", "cardiology", ["uz-Latn", "ru"], 120000),
                ("A. Demo", "pulmonology", ["uz-Latn", "uz-Cyrl"], 110000),
            ]),
            ("chilonzor", "Chilonzor", "41.285200", "69.204000", [
                ("S. Demo", "primary", ["uz-Latn", "uz-Cyrl", "ru"], 65000),
            ]),
        ]
        local_today = timezone.now().astimezone(TASHKENT).date()
        today = datetime.combine(local_today, time(10), tzinfo=TASHKENT)
        for district, name, latitude, longitude, doctors in points:
            DistrictReference.objects.get_or_create(
                district=district,
                defaults={"latitude": latitude, "longitude": longitude,
                          "source": "HayotPlus synthetic booking demo", "synthetic": True},
            )
            center, _ = Clinic.objects.get_or_create(
                name=f"HayotPlus Demo · {name}", synthetic=True,
                defaults={"district": district, "address": f"Demo · {name}", "verified": True},
            )
            if center.latitude is None:
                center.latitude, center.longitude = latitude, longitude
                center.save(update_fields=["latitude", "longitude"])
            for doctor_name, specialty, languages, price in doctors:
                doctor, _ = Doctor.objects.get_or_create(
                    clinic=center, name=doctor_name,
                    defaults={"specialty": specialty, "languages": languages, "license_verified": True},
                )
                for day in range(1, 8):
                    for hour in (0, 2, 5):
                        Slot.objects.get_or_create(
                            doctor=doctor, starts_at=today + timedelta(days=day, hours=hour),
                            defaults={"price_uzs": price},
                        )
        self.stdout.write("Synthetic appointment catalog is ready.")
