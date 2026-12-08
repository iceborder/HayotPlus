// Air Stage 1 (/air): pure model helpers and the Open-Meteo Air Quality data layer.
// Everything shown on /air is a CAMS model estimate delivered through Open-Meteo —
// never an observation (BR-05). No synthetic or sample data on this route.
// PM2.5 reference AQI follows D-42: US EPA breakpoints over the mean of 24 completed
// Tashkent hours (airHistory in home-conditions.js); AQI and the WHO comparison are
// hidden when any of the 24 hours is a gap. Stage 1 carries no exposure advice (AI-G,
// D-41/D-42): the WHO numbers are a reference, not a recommendation.

import { airHistory, pm25ToAqi, WHO_PM25_DAILY } from './home-conditions.js';
import { tashkentModelTime } from './home-environment.js';

export { airHistory, pm25ToAqi, WHO_PM25_DAILY };

// WHO 2021 annual PM2.5 guideline level (µg/m³). The 24-hour guideline (15) comes
// from home-conditions.js.
export const WHO_PM25_ANNUAL = 5;

export const airStage1CacheMs = 10 * 60_000;
export const airStage1TimeoutMs = 8_000;
export const airStage1BypassCooldownMs = 60_000;
// AC-07 wording: an estimate ages visibly, is explicitly stale from 90 minutes,
// and is hidden past three hours instead of being shown as current.
export const airStage1StaleMs = 90 * 60_000;
export const airStage1HideMs = 180 * 60_000;

const airUrl = 'https://air-quality-api.open-meteo.com/v1/air-quality?'
  + 'latitude=41.2995&longitude=69.2401'
  + '&current=pm2_5,pm10,nitrogen_dioxide,ozone,sulphur_dioxide,carbon_monoxide,us_aqi,uv_index'
  + '&hourly=pm2_5,pm10,us_aqi,ozone'
  + '&past_days=1&forecast_days=5&timezone=Asia%2FTashkent';

export function getCategory(pm25) {
  return pm25ToAqi(pm25)?.category ?? null;
}

export function compareToWho(mean24h, annualMean) {
  const daily = Number.isFinite(mean24h) && mean24h >= 0
    ? { mean: mean24h, guideline: WHO_PM25_DAILY, ratio: Number((mean24h / WHO_PM25_DAILY).toFixed(2)) }
    : null;
  const annual = annualMean === undefined ? null
    : Number.isFinite(annualMean) && annualMean >= 0
      ? { mean: annualMean, guideline: WHO_PM25_ANNUAL, ratio: Number((annualMean / WHO_PM25_ANNUAL).toFixed(2)) }
      : null;
  return { daily, annual };
}

export function getFreshness(timestamp, now = Date.now()) {
  const time = timestamp instanceof Date ? timestamp.getTime() : timestamp;
  const ms = typeof time === 'string'
    ? (/T\d\d:\d\d$/.test(time) ? tashkentModelTime(time) : Date.parse(time)) : time;
  if (!Number.isFinite(ms) || !Number.isFinite(now) || ms > now) return { state: 'unknown', ageMinutes: null };
  const ageMinutes = Math.floor((now - ms) / 60_000);
  const state = ageMinutes < 60 ? 'fresh'
    : ms > now - airStage1StaleMs ? 'aging'
      : ms >= now - airStage1HideMs ? 'stale' : 'expired';
  return { state, ageMinutes };
}

let cache = null;   // { data, fetchedAt, expiresAt }
let pending = null;

async function requestAirStage1(fetchImpl, now) {
  // The 8-second budget covers the whole exchange, including the response body:
  // response.json() shares the controller signal, so a slow body stream aborts too.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), airStage1TimeoutMs);
  try {
    const response = await fetchImpl(airUrl, {
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: controller.signal,
    });
    if (!response.ok) throw new Error('Open-Meteo air quality request failed');
    const data = await response.json();
    const current = data?.current;
    const hourTimes = data?.hourly?.time;
    const timestamp = tashkentModelTime(current?.time);
    if (!Number.isFinite(current?.pm2_5) || current.pm2_5 < 0
        || getFreshness(timestamp, now).state === 'unknown'
        || !Array.isArray(hourTimes) || hourTimes.length === 0) {
      throw new Error('Open-Meteo air quality payload is malformed');
    }
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

export async function loadAirStage1({ bypass = false, now = Date.now(), fetchImpl = fetch } = {}) {
  if (bypass) cache = null;
  else if (cache && cache.expiresAt > now) return cache;
  else cache = null;
  // Concurrent callers share one request; a failed request is never cached.
  if (!pending) {
    pending = requestAirStage1(fetchImpl, now)
      .then(data => {
        cache = { data, expiresAt: now + airStage1CacheMs };
        return cache;
      })
      .finally(() => { pending = null; });
  }
  return pending;
}
