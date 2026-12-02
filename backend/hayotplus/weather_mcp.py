"""Read-only MCP tool for modelled weather at a fixed city reference point."""

import json
import math
import os
import subprocess
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Literal, TypedDict
from urllib.parse import urlencode
from urllib.request import urlopen

from mcp.server.fastmcp import FastMCP

mcp = FastMCP("HayotPlus weather")
SOURCE = "https://open-meteo.com/"


class ForecastDay(TypedDict):
    date: str
    min_c: float
    max_c: float


class CityWeather(TypedDict):
    kind: Literal["model"]
    source: str
    source_url: str
    valid_at: str
    temperature_c: float
    feels_like_c: float
    wind_kmh: float
    forecast: list[ForecastDay]


def _number(value):
    if type(value) not in (int, float) or not math.isfinite(value):
        raise ValueError("Invalid weather value")
    return value


def _read_forecast(url):
    if sys.platform == "win32":
        # Use Schannel and the Windows trust store for certificate-chain validation.
        curl = Path(os.environ["SystemRoot"]) / "System32" / "curl.exe"
        response = subprocess.run([
            str(curl), "-q", "--fail", "--silent", "--show-error", "--proto", "=https",
            "--max-time", "5", "--max-filesize", "65536", url,
        ], check=True, capture_output=True, timeout=6, creationflags=subprocess.CREATE_NO_WINDOW)
        return json.loads(response.stdout)
    with urlopen(url, timeout=4) as response:
        return json.loads(response.read(65536))


@mcp.tool(structured_output=True)
def tashkent_weather() -> CityWeather:
    """Return modelled current conditions and the seven-day outlook for Tashkent."""
    query = urlencode({
        "latitude": 41.31, "longitude": 69.24,
        "timezone": "Asia/Tashkent", "forecast_days": 7,
        "temperature_unit": "celsius", "wind_speed_unit": "kmh",
        "current": "temperature_2m,apparent_temperature,wind_speed_10m",
        "daily": "temperature_2m_min,temperature_2m_max",
    })
    data = _read_forecast(f"https://api.open-meteo.com/v1/forecast?{query}")

    current, daily = data["current"], data["daily"]
    forecast = [
        {"date": date.fromisoformat(day).isoformat(), "min_c": _number(low), "max_c": _number(high)}
        for day, low, high in zip(
            daily["time"], daily["temperature_2m_min"], daily["temperature_2m_max"], strict=True,
        )
    ]
    if len(forecast) != 7 or data["timezone"] != "Asia/Tashkent":
        raise ValueError("Unexpected forecast")
    valid_at = datetime.fromisoformat(current["time"])
    if valid_at.tzinfo is not None:
        raise ValueError("Unexpected model timestamp")
    # This API query requests Tashkent wall time; the provider also returns its UTC offset.
    offset = data["utc_offset_seconds"]
    if offset != 18000:
        raise ValueError("Unexpected weather offset")
    return {
        "kind": "model",
        "source": "Open-Meteo",
        "source_url": SOURCE,
        "valid_at": valid_at.replace(tzinfo=timezone(timedelta(seconds=offset))).astimezone(timezone.utc).isoformat(),
        "temperature_c": _number(current["temperature_2m"]),
        "feels_like_c": _number(current["apparent_temperature"]),
        "wind_kmh": _number(current["wind_speed_10m"]),
        "forecast": forecast,
    }


if __name__ == "__main__":
    mcp.run(transport="stdio")
