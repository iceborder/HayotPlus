from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from .models import DemoAirObservation


DEMO_DISTRICT = "tashkent-demo"
DEMO_SOURCE = "synthetic-fixture"
DEMO_STATION = "demo-station"
FRESHNESS_WINDOW = timedelta(minutes=90)
TASHKENT = ZoneInfo("Asia/Tashkent")


def current_air(at):
    # A fixture dated in the future is neither an observation nor a forecast.
    sample = (
        DemoAirObservation.objects.filter(
            district=DEMO_DISTRICT,
            source=DEMO_SOURCE,
            station=DEMO_STATION,
            quality="synthetic",
            unit="µg/m³",
            averaging_minutes=60,
            observed_at__lte=at,
        )
        .order_by("-observed_at")
        .first()
    )
    payload = {
        "district": DEMO_DISTRICT,
        "synthetic": True,
        "freshness": "unavailable",
        "observation": None,
        "aqi": None,
        "forecast": None,
    }
    if sample is None:
        return payload

    payload["freshness"] = "fresh" if at - sample.observed_at < FRESHNESS_WINDOW else "stale"
    payload["observation"] = {
        "id": sample.pk,
        "kind": "observation",
        "pollutant": "PM2.5",
        "value": str(sample.value),
        "unit": sample.unit,
        "averaging_minutes": sample.averaging_minutes,
        "observed_at": sample.observed_at.astimezone(timezone.utc).isoformat().replace("+00:00", "Z"),
        "source": sample.source,
        "station": sample.station,
        "quality": sample.quality,
    }
    return payload


DIGEST_COPY = {
    "ru": {
        "unavailable": "Демо. Данных о воздухе пока нет.",
        "fresh": "Демо. Синтетическое измерение",
        "stale": "Демо. Данные устарели. Последнее синтетическое измерение",
        "local_time": "время Ташкента",
    },
    "uz-Latn": {
        "unavailable": "Demo. Havo haqida ma’lumot hozircha yo‘q.",
        "fresh": "Demo. Sun’iy o‘lchov",
        "stale": "Demo. Ma’lumot eskirgan. Oxirgi sun’iy o‘lchov",
        "local_time": "Toshkent vaqti",
    },
    "uz-Cyrl": {
        "unavailable": "Демо. Ҳаво ҳақида маълумот ҳозирча йўқ.",
        "fresh": "Демо. Сунъий ўлчов",
        "stale": "Демо. Маълумот эскирган. Охирги сунъий ўлчов",
        "local_time": "Тошкент вақти",
    },
}


def digest_text(payload, locale):
    copy = DIGEST_COPY[locale]
    sample = payload["observation"]
    if sample is None:
        return copy["unavailable"]
    local = datetime.fromisoformat(sample["observed_at"]).astimezone(TASHKENT)
    return (
        f"{copy[payload['freshness']]} {sample['pollutant']} — "
        f"{sample['value']} {sample['unit']} "
        f"({local:%d.%m.%Y %H:%M}, {copy['local_time']})."
    )
