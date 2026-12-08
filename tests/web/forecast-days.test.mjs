import assert from 'node:assert/strict';
import { test } from 'node:test';
import { forecastHighlights, getForecastDays } from '../../clients/web/forecast-days.js';

const hour = 3_600_000;
const localMidnight = Date.parse('2026-12-04T19:00:00Z');
const wallTime = instant => new Date(instant + 5 * hour).toISOString().slice(0, 16);

test('calendar starts on the current Tashkent date and looks weather up by date', () => {
  const forecast = getForecastDays(localMidnight + 1, {
    time: ['2026-12-04', '2026-12-05', '2026-12-06'],
    temperature_2m_min: [-2, -7, -4],
    temperature_2m_max: [4, 3, 5],
    apparent_temperature_max: [1, -1, 1],
    wind_speed_10m_max: [20, 25, 30],
    precipitation_sum: [0, 3.5, 1],
    sunrise: ['2026-12-04T07:29', '2026-12-05T07:30', '2026-12-06T07:31'],
  });
  assert.equal(forecast.length, 7);
  assert.deepEqual(forecast.map(day => day.date), [
    '2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11',
  ]);
  assert.deepEqual(forecast.filter(day => day.today).map(day => day.date), ['2026-12-05']);
  assert.equal(forecast[0].weather.min, -7);
  assert.equal(forecast[0].weather.apparentMax, -1);
  assert.equal(forecast[0].weather.windMax, 25);
  assert.equal(forecast[0].weather.precipitation, 3.5);
  assert.equal(forecast[0].weather.sunrise, Date.parse('2026-12-05T02:30:00Z'));
  assert.equal(forecast[2].weather, null);
});

test('daily CAMS values require 24 hours; zero counts and incomplete days are excluded from ranking', () => {
  const time = Array.from({ length: 72 }, (_, i) => wallTime(localMidnight + i * hour));
  const pm2_5 = [...Array(24).fill(18.5), ...Array(24).fill(0), ...Array(23).fill(0), null];
  const forecast = getForecastDays(localMidnight + 1, undefined, { time, pm2_5 });
  assert.deepEqual(forecast.map(day => day.air), [
    { pm25: 18.5, category: 'moderate' }, { pm25: 0, category: 'good' }, ...Array(5).fill(null),
  ]);
  assert.deepEqual(forecastHighlights(forecast), { bestAir: '2026-12-06', coldest: undefined });
});

test('equally cold days retain the first day and ignore absent values', () => {
  const days = [
    { date: '2026-12-05', weather: null },
    { date: '2026-12-06', weather: { min: -10 }, air: { pm25: 12 } },
    { date: '2026-12-07', weather: { min: -10 }, air: { pm25: 12 } },
    { date: '2026-12-08', weather: { min: -9 }, air: null },
  ];
  assert.deepEqual(forecastHighlights(days), { coldest: '2026-12-06', bestAir: '2026-12-06' });
});
