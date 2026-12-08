import assert from 'node:assert/strict';
import { test } from 'node:test';
import { airHistory, outfitBand, pm25ToAqi, temperatureForecast, weatherKind } from '../../clients/web/home-conditions.js';

const hour = 3_600_000;
const end = Date.parse('2026-12-02T19:00:00Z');
const tashkentTime = time => new Date(time + 5 * hour).toISOString().slice(0, 16);

test('PM2.5 AQI brackets include exact boundaries, interpolation and values above 500', () => {
  for (const [value, index, category] of [
    [0, 0, 'good'], [9.09, 50, 'good'],
    [9.1, 51, 'moderate'], [18.5, 69, 'moderate'], [35.4, 100, 'moderate'],
    [35.5, 101, 'sensitive'], [55.4, 150, 'sensitive'],
    [55.5, 151, 'unhealthy'], [125.4, 200, 'unhealthy'],
    [125.5, 201, 'very-unhealthy'], [225.4, 300, 'very-unhealthy'],
    [225.5, 301, 'hazardous'], [325.4, 500, 'hazardous'], [340, 529, 'hazardous'],
  ]) {
    assert.deepEqual(pm25ToAqi(value), { index, category }, String(value));
  }
  for (const missing of [undefined, null, NaN, Infinity, -1, '18.5']) assert.equal(pm25ToAqi(missing), null);
});

test('air history takes the 24 completed Tashkent hours and uses the modeled mean', () => {
  const hourly = {
    time: Array.from({ length: 27 }, (_, i) => tashkentTime(end + (i - 25) * hour)),
    pm2_5: [500, ...Array(24).fill(9.1), 500, 500],
  };
  const result = airHistory(hourly, end + 15 * 60_000);
  assert.deepEqual(result.values, Array(24).fill(9.1));
  assert.ok(Math.abs(result.average - 9.1) < 1e-9);
  assert.deepEqual(result.aqi, { index: 51, category: 'moderate' });

  hourly.pm2_5[1] = null;
  hourly.pm2_5[2] = -2;
  const incomplete = airHistory(hourly, end);
  assert.deepEqual(incomplete.values.slice(0, 3), [null, null, 9.1]);
  assert.equal(incomplete.average, null);
  assert.equal(incomplete.aqi, null);
});

test('temperature chart starts on the next available hour and preserves gaps and zero', () => {
  const hourly = {
    time: Array.from({ length: 26 }, (_, i) => tashkentTime(end + i * hour)),
    temperature_2m: [-9, 0, null, ...Array(23).fill(5)],
  };
  assert.deepEqual(temperatureForecast(hourly, end + 60_000), [0, null, ...Array(22).fill(5)]);
  assert.equal(temperatureForecast(hourly, end)[0], -9);
});

test('weather code and outfit boundaries select sensible fallback states', () => {
  assert.deepEqual([0, 3, 48, 66, 73, 97, 99, null].map(weatherKind),
    ['clear', 'cloudy', 'fog', 'rain', 'snow', 'thunderstorm', 'thunderstorm', null]);
  assert.deepEqual([-11, -10, 0, 10, 20, 30, 31, null].map(outfitBand),
    ['freezing', 'cold', 'cool', 'mild', 'warm', 'warm', 'hot', null]);
});
