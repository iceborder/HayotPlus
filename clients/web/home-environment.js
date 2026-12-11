const minuteMs = 60_000;
export const homeEnvironmentCacheMs = 10 * minuteMs;
export const homeEnvironmentMaxAgeMs = 90 * minuteMs;

const common = 'latitude=41.2995&longitude=69.2401&timezone=Asia%2FTashkent';
const endpoints = {
  air: {
    url: 'https://air-quality-api.open-meteo.com/v1/air-quality?' + common
      + '&current=pm2_5,pm10,us_aqi&hourly=pm2_5&past_days=1&forecast_days=7',
    metric: 'pm2_5',
  },
  weather: {
    url: 'https://api.open-meteo.com/v1/forecast?' + common
      + '&current=temperature_2m,apparent_temperature,wind_speed_10m,weather_code,relative_humidity_2m,precipitation'
      + '&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,uv_index'
      + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset'
      + ',wind_speed_10m_max,precipitation_sum,apparent_temperature_max,uv_index_max'
      + '&past_days=1&forecast_days=7&temperature_unit=celsius&wind_speed_unit=kmh',
    metric: 'temperature_2m',
  },
};

const cache = new Map();
const pending = new Map();

export function tashkentModelTime(time) {
  if (typeof time !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(time)) return NaN;
  const timestamp = Date.parse(time + '+05:00');
  if (!Number.isFinite(timestamp)) return NaN;
  const local = new Date(timestamp + 5 * 3_600_000).toISOString().slice(0, 16);
  return local === time ? timestamp : NaN;
}

export function homeEnvironmentTime(data) {
  return tashkentModelTime(data?.current?.time);
}
async function request(endpoint) {
  const response = await fetch(endpoint.url, {
    cache: 'no-store',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error('Open-Meteo request failed');
  const data = await response.json();
  const now = Date.now();
  const timestamp = homeEnvironmentTime(data);
  const value = data?.current?.[endpoint.metric];
  if (!Number.isFinite(value) || (endpoint.metric === 'pm2_5' && value < 0)
      || !Number.isFinite(timestamp) || timestamp > now || now - timestamp >= homeEnvironmentMaxAgeMs) {
    throw new Error('Open-Meteo current data is missing or expired');
  }
  return {
    data,
    expiresAt: Math.min(now + homeEnvironmentCacheMs, timestamp + homeEnvironmentMaxAgeMs),
  };
}

export async function loadHomeEnvironment(kind) {
  if (!Object.hasOwn(endpoints, kind)) throw new Error('Unknown environment data source');
  const cached = cache.get(kind);
  if (cached && cached.expiresAt > Date.now()) return cached;
  cache.delete(kind);

  if (!pending.has(kind)) {
    pending.set(kind, request(endpoints[kind])
      .then(entry => {
        cache.set(kind, entry);
        return entry;
      })
      .finally(() => pending.delete(kind)));
  }
  return pending.get(kind);
}
