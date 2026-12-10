import assert from 'node:assert/strict';
import { test } from 'node:test';
import { airHistory, displayedTemperature, outfitBand, pm25ToAqi, precipitationForecast, temperatureForecast, weatherKind } from '../../clients/web/home-conditions.js';
import { tashkentModelTime } from '../../clients/web/home-environment.js';

const hour = 3_600_000;
const end = Date.parse('2026-12-02T19:00:00Z');
const tashkentTime = time => new Date(time + 5 * hour).toISOString().slice(0, 16);

test('model timestamps reject invalid calendar dates and rolled-over clock values', () => {
  for (const time of ['2026-02-29T12:00', '2026-04-31T00:00', '2026-12-08T24:00', '2026-12-08T00:60']) {
    assert.ok(Number.isNaN(tashkentModelTime(time)), time);
  }
  assert.equal(tashkentModelTime('2028-02-29T00:00'), Date.parse('2028-02-28T19:00:00Z'));
});

test('temperatures preserve hundredths near zero in each site locale', () => {
  const values = [-0.51, -0.5, -0.49, -0.01, 0, 0.49, 0.5];
  assert.deepEqual(values.map(displayedTemperature), values);
  for (const locale of ['ru', 'uz-Latn', 'uz-Cyrl', 'en']) {
    const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 2, signDisplay: 'exceptZero' });
    assert.equal(format.format(displayedTemperature(-0)), '0');
    assert.match(format.format(displayedTemperature(-0.01)), /^-/);
  }
  for (const value of [null, undefined, NaN, Infinity, '0']) assert.equal(displayedTemperature(value), null);
});

test('remaining-day precipitation peak can occur after the three nearest intervals', () => {
  const day = '2026-12-02';
  const midnight = Date.parse('2026-12-02T19:00:00Z');
  const now = midnight - 3.5 * hour;
  const forecast = {
    time: [-3, -2, -1, 0].map(offset => tashkentTime(midnight + offset * hour)),
    precipitation_probability: [0, 0, 0, 50],
    weather_code: [0, 0, 0, 71],
  };
  const result = precipitationForecast(forecast, now, day);
  assert.deepEqual(result.intervals.map(({ value }) => value), [0, 0, 0]);
  assert.deepEqual(result.peak, { end: midnight, value: 50, kind: 'snow' });
  forecast.precipitation_probability[1] = null;
  assert.equal(precipitationForecast(forecast, now, day).peak, null);
  assert.deepEqual(precipitationForecast(forecast, now, day).intervals.map(({ value }) => value), [0, null, 0]);
  forecast.time.push(forecast.time[0]);
  forecast.precipitation_probability.push(100);
  assert.equal(precipitationForecast(forecast, now, day).intervals[0].value, null);
});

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
