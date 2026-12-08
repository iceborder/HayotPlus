import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  airHistory, compareToWho, getCategory, getFreshness, loadAirStage1,
  WHO_PM25_ANNUAL, WHO_PM25_DAILY, pm25ToAqi,
} from '../../clients/web/air-stage1.js';
import { pollutantAssessment } from '../../clients/web/air-pollutants.js';

const minute = 60_000;
const now = Date.parse('2026-12-04T12:00:00Z');

test('AQI overview and pollutant card agree at a fractional mean and reject duplicate hours', () => {
  const hour = 3_600_000;
  const times = Array.from({ length: 24 }, (_, i) => new Date(now - (24 - i) * hour + 5 * hour).toISOString().slice(0, 16));
  const hourly = { time: times, pm2_5: Array.from({ length: 24 }, (_, i) => i % 2 ? 35.6 : 35.4) };
  assert.deepEqual(airHistory(hourly, now).aqi, { index: 101, category: 'sensitive' });
  assert.equal(pollutantAssessment('pm2_5', hourly, now).category, 'sensitive');
  hourly.time.push(times[12]);
  hourly.pm2_5.push(35.5);
  assert.equal(airHistory(hourly, now).aqi, null);
  assert.equal(pollutantAssessment('pm2_5', hourly, now).category, null);
});

// Six EPA PM2.5 category boundaries, each from both sides.
test('PM2.5 AQI hits every EPA category boundary', () => {
  for (const [value, index, category] of [
    [9.0, 50, 'good'], [9.1, 51, 'moderate'],
    [35.4, 100, 'moderate'], [35.5, 101, 'sensitive'],
    [55.4, 150, 'sensitive'], [55.5, 151, 'unhealthy'],
    [125.4, 200, 'unhealthy'], [125.5, 201, 'very-unhealthy'],
    [225.4, 300, 'very-unhealthy'], [225.5, 301, 'hazardous'],
    [325.4, 500, 'hazardous'], [325.5, 500, 'hazardous'],
  ]) {
    assert.deepEqual(pm25ToAqi(value), { index, category }, String(value));
  }
  for (const missing of [undefined, null, NaN, Infinity, -0.1, '9.1']) {
    assert.equal(pm25ToAqi(missing), null, String(missing));
  }
});

test('getCategory maps PM2.5 concentrations and rejects invalid values', () => {
  for (const [value, category] of [
    [9, 'good'], [9.1, 'moderate'], [35.5, 'sensitive'],
    [55.5, 'unhealthy'], [125.5, 'very-unhealthy'], [225.5, 'hazardous'],
  ]) assert.equal(getCategory(value), category, String(value));
  for (const bad of [NaN, Infinity, -1, null, undefined, '51']) assert.equal(getCategory(bad), null);
});

test('compareToWho uses the 24 h mean against 15 and the optional annual mean against 5', () => {
  assert.equal(WHO_PM25_DAILY, 15);
  assert.equal(WHO_PM25_ANNUAL, 5);
  assert.deepEqual(compareToWho(30), { daily: { mean: 30, guideline: 15, ratio: 2 }, annual: null });
  assert.deepEqual(compareToWho(30, 10), {
    daily: { mean: 30, guideline: 15, ratio: 2 },
    annual: { mean: 10, guideline: 5, ratio: 2 },
  });
  assert.deepEqual(compareToWho(0), { daily: { mean: 0, guideline: 15, ratio: 0 }, annual: null });
  assert.deepEqual(compareToWho(-1), { daily: null, annual: null });
  assert.deepEqual(compareToWho(NaN, 'x'), { daily: null, annual: null });
  assert.deepEqual(compareToWho(7.5, null), { daily: { mean: 7.5, guideline: 15, ratio: 0.5 }, annual: null });
});

test('getFreshness follows the AC-07 wording: fresh, aged, stale at 90 minutes, hidden past 3 hours', () => {
  const at = minutes => now - minutes * minute;
  assert.deepEqual(getFreshness(at(0), now), { state: 'fresh', ageMinutes: 0 });
  assert.deepEqual(getFreshness('2026-12-04T16:00', now), { state: 'aging', ageMinutes: 60 });
  assert.deepEqual(getFreshness(at(59), now), { state: 'fresh', ageMinutes: 59 });
  assert.deepEqual(getFreshness(at(60), now), { state: 'aging', ageMinutes: 60 });
  assert.deepEqual(getFreshness(at(89), now), { state: 'aging', ageMinutes: 89 });
  assert.deepEqual(getFreshness(at(90), now), { state: 'stale', ageMinutes: 90 });
  assert.deepEqual(getFreshness(at(180), now), { state: 'stale', ageMinutes: 180 });
  assert.deepEqual(getFreshness(at(181), now), { state: 'expired', ageMinutes: 181 });
  for (const bad of [NaN, null, undefined, 'not-a-time', now + minute]) {
    assert.equal(getFreshness(bad, now).state, 'unknown', String(bad));
  }
});

test('the reference AQI hides when the 24 completed hours have a gap (D-42)', () => {
  const hour = 3_600_000;
  const tashkentTime = time => new Date(time + 5 * hour).toISOString().slice(0, 16);
  const hourly = {
    time: Array.from({ length: 25 }, (_, i) => tashkentTime(now - (25 - i) * hour)),
    pm2_5: Array(25).fill(9.1),
  };
  const complete = airHistory(hourly, now);
  assert.deepEqual(complete.aqi, { index: 51, category: 'moderate' });
  hourly.pm2_5[3] = null;
  const gapped = airHistory(hourly, now);
  assert.equal(gapped.aqi, null);
  assert.equal(compareToWho(gapped.average).daily, null);
});

test('the loader dedupes concurrent requests, caches for 10 minutes and honours bypass', async () => {
  const payload = () => ({
    current: { time: '2026-12-04T17:00', pm2_5: 12.3 },
    hourly: { time: ['2026-12-04T17:00'], pm2_5: [12.3], pm10: [20], us_aqi: [45] },
  });
  let calls = 0;
  const fetchImpl = async () => {
    calls += 1;
    return { ok: true, json: async () => payload() };
  };
  const [first, second] = await Promise.all([
    loadAirStage1({ bypass: true, now, fetchImpl }),
    loadAirStage1({ bypass: true, now, fetchImpl }),
  ]);
  assert.equal(calls, 1);                                  // concurrent requests share one exchange
  assert.equal((await loadAirStage1({ now, fetchImpl })).data, first.data); // 10-minute cache hit
  assert.deepEqual(second.data.current.pm2_5, 12.3);
  await loadAirStage1({ bypass: true, now, fetchImpl });   // manual refresh bypasses the cache
  assert.equal(calls, 2);
  const later = now + 10 * minute + 1;
  await loadAirStage1({ now: later, fetchImpl });          // expired cache fetches again
  assert.equal(calls, 3);
});

test('a failed or malformed exchange is never cached and the next load retries', async () => {
  let calls = 0;
  const fetchImpl = async () => {
    calls += 1;
    if (calls === 1) return { ok: false, status: 503, json: async () => ({}) };
    if (calls === 2) return { ok: true, json: async () => ({ hourly: { time: [] } }) }; // no current block
    return { ok: true, json: async () => ({
      current: { time: '2026-12-04T17:00', pm2_5: calls === 3 ? null : 0 },
      hourly: { time: ['2026-12-04T17:00'] },
    }) };
  };
  await assert.rejects(loadAirStage1({ bypass: true, fetchImpl }));
  await assert.rejects(loadAirStage1({ fetchImpl }));
  await assert.rejects(loadAirStage1({ now, fetchImpl }));
  const success = await loadAirStage1({ now, fetchImpl });
  assert.equal(calls, 4);
  assert.equal(success.data.current.pm2_5, 0);
});

test('the eight-second timeout also aborts a stalled response body', async ({ mock }) => {
  mock.timers.enable({ apis: ['setTimeout'] });
  let signal;
  let readingBody;
  const bodyStarted = new Promise(resolve => { readingBody = resolve; });
  const fetchImpl = async (_url, options) => {
    signal = options.signal;
    return {
      ok: true,
      json: () => new Promise((_, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
        readingBody();
      }),
    };
  };
  const result = assert.rejects(loadAirStage1({ bypass: true, now, fetchImpl }), { name: 'AbortError' });
  await bodyStarted;
  mock.timers.tick(7999);
  assert.equal(signal.aborted, false);
  mock.timers.tick(1);
  await result;
  assert.equal(signal.aborted, true);
});
