"""Serve the public city-level weather card through a fixed local MCP tool."""

import asyncio
import sys
from threading import Lock

from django.conf import settings
from django.core.cache import cache
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.http import require_GET
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client
from mcp.shared.exceptions import McpError

from .http import problem_response

WEATHER_KEY = "tashkent-weather-v1"
WEATHER_CHECK_KEY = "tashkent-weather-check-v1"
_fetch_lock = Lock()


async def fetch_weather():
    server = StdioServerParameters(
        command=sys.executable, args=["-m", "hayotplus.weather_mcp"], cwd=settings.BASE_DIR,
    )
    async with asyncio.timeout(8):
        async with stdio_client(server) as (reader, writer):
            async with ClientSession(reader, writer) as session:
                await session.initialize()
                result = await session.call_tool("tashkent_weather", {})
    if result.isError or not result.structuredContent:
        raise ValueError("Weather MCP returned no data")
    return result.structuredContent


@require_GET
def weather_preview(request):
    # The same non-personal data serves all browsers. Prevent parallel cache misses.
    with _fetch_lock:
        data = cache.get(WEATHER_KEY)
        if data is None:
            status = cache.get(WEATHER_CHECK_KEY, {})
            try:
                data = asyncio.run(fetch_weather())
            except (TimeoutError, OSError, ValueError, McpError, ExceptionGroup):
                data = {}
            checked_at = timezone.now()
            cache.set(WEATHER_CHECK_KEY, {
                "last_checked_at": checked_at,
                "last_success_at": checked_at if data else status.get("last_success_at"),
                "succeeded": bool(data),
            }, timeout=86400)
            cache.set(WEATHER_KEY, data, timeout=3600 if data else 30)
    if not data:
        return problem_response(503)
    return JsonResponse(data)
