export const kpUrl = 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json';
export const kpInterval = 3 * 60 * 60_000;
export const stormThreshold = 5;

export function completedKpIntervals(payload, now = Date.now()) {
  if (!Array.isArray(payload)) return [];
  const intervals = new Map();
  for (const { time_tag: stamp, Kp: kp } of payload.filter(row => row && typeof row === 'object')) {
    if (typeof stamp !== 'string' || !/^\d{4}-\d{2}-\d{2}T(?:00|03|06|09|12|15|18|21):00:00$/.test(stamp)) continue;
    const start = Date.parse(stamp + 'Z');
    if (!Number.isFinite(start) || new Date(start).toISOString().slice(0, 19) !== stamp) continue;
    const end = start + kpInterval;
    if (end <= now && Number.isFinite(kp) && kp >= 0 && kp <= 9) intervals.set(start, { start, end, kp });
  }
  return [...intervals.values()].sort((a, b) => b.start - a.start);
}

export async function loadKpIntervals(signal) {
  const response = await fetch(kpUrl, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
  });
  if (!response.ok) throw new Error('NOAA Kp request failed');
  return completedKpIntervals(await response.json());
}
