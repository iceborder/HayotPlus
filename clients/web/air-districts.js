// Air Stage 4 — batched district estimates for the /air page.
// One Open-Meteo CAMS request with comma-separated coordinates: the API returns
// results in the documented order of the input coordinates, so each entry is mapped
// back by index; missing or short responses leave those districts empty instead of
// shifting positions. Cache/dedupe/timeout follow the Stage 1 transport.
// A district value is the model at the district center (coordinates are
// "approximate, please verify" — see AIR_DISTRICT_CENTERS); it is never a station
// measurement and never the city-wide estimate (D-45, DS-1/2).
import { AIR_DISTRICT_CENTERS } from './air-hero.jsx';
import { pm25ToAqi } from './home-conditions.js';
import { tashkentModelTime } from './home-environment.js';
import { windowMean } from './air-pollutants.js';

export const airDistrictsCacheMs = 10 * 60_000;
export const airDistrictsTimeoutMs = 8_000;

const ids = Object.keys(AIR_DISTRICT_CENTERS);
const latParam = ids.map(id => AIR_DISTRICT_CENTERS[id][0]).join(',');
const lonParam = ids.map(id => AIR_DISTRICT_CENTERS[id][1]).join(',');

const airDistrictsUrl = 'https://air-quality-api.open-meteo.com/v1/air-quality?'
  + `latitude=${latParam}&longitude=${lonParam}`
  + '&current=pm2_5&hourly=pm2_5&past_days=1&forecast_days=1&timezone=Asia%2FTashkent';

function assessEntry(id, entry) {
  const time = tashkentModelTime(entry?.current?.time);
  const value = Number(entry?.current?.pm2_5);
  const mean = Number.isFinite(time) ? windowMean(entry?.hourly, 'pm2_5', time, 24) : null;
  const aqi = mean !== null ? pm25ToAqi(mean) : null;
  return {
    id,
    time: Number.isFinite(time) ? time : null,
    value: Number.isFinite(value) && value >= 0 ? value : null,
    mean24: mean,
    category: aqi?.category ?? null,
    index: aqi?.index ?? null,
    ok: mean !== null, // a category is claimed only with 24 completed hours (D-42)
  };
}

let cache = null;   // { fetchedAt, expiresAt, districts, received }
let pending = null;

async function requestAirDistricts(fetchImpl, now) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), airDistrictsTimeoutMs);
  try {
    const response = await fetchImpl(airDistrictsUrl, {
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: controller.signal,
    });
    if (!response.ok) throw new Error('Open-Meteo districts request failed');
    const data = await response.json();
    // A single coordinate returns an object, several return an array; either way the
    // documented order of coordinates is preserved and positions never shift.
    const results = Array.isArray(data) ? data : [data];
    const districts = ids.map((id, index) => assessEntry(id, results[index]));
    if (!districts.some(row => row.time !== null)) {
      throw new Error('Open-Meteo districts payload is malformed');
    }
    return { fetchedAt: Date.now(), expiresAt: now + airDistrictsCacheMs, districts, received: results.length };
  } finally {
    clearTimeout(timeout);
  }
}

export async function loadAirDistricts({ bypass = false, now = Date.now(), fetchImpl = fetch } = {}) {
  if (bypass) cache = null;
  else if (cache && cache.expiresAt > now) return cache;
  else cache = null;
  if (!pending) {
    pending = requestAirDistricts(fetchImpl, now)
      .then(result => { cache = result; return result; })
      .finally(() => { pending = null; });
  }
  return pending;
}
