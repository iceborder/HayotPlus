import assert from 'node:assert/strict';
import test from 'node:test';
import { completedKpIntervals } from '../../clients/web/geomagnetic-data.js';
import { hourlyPoints } from '../../clients/web/air-pollutants.js';

test('NOAA estimates use completed three-hour UTC windows and preserve zero', () => {
  const now = Date.parse('2026-12-11T06:00:00Z');
  const source = [
    { time_tag: '2026-12-11T03:00:00', Kp: 0 },
    { time_tag: '2026-12-11T06:00:00', Kp: 6 },
    { time_tag: '2026-12-11T00:00:00', Kp: 5.33 },
    { time_tag: '2026-12-10T21:00:00', Kp: null },
    { time_tag: '2026-12-10T18:00:00', Kp: 11 },
    { time_tag: '2026-11-31T18:00:00', Kp: 3 },
  ];
  assert.deepEqual(completedKpIntervals(source, now), [
    { start: Date.parse('2026-12-11T03:00:00Z'), end: now, kp: 0 },
    { start: Date.parse('2026-12-11T00:00:00Z'), end: Date.parse('2026-12-11T03:00:00Z'), kp: 5.33 },
  ]);
  assert.deepEqual(completedKpIntervals({}, now), []);
});

test('hourly model history accepts sub-zero temperatures but rejects negative PM2.5', () => {
  const hourly = { time: ['2026-12-11T04:00'], apparent_temperature: [-2.5], pm2_5: [-1] };
  const time = Date.parse('2026-12-11T04:00:00+05:00');
  assert.deepEqual(hourlyPoints(hourly, time, 1, 'past', 'apparent_temperature'), [{ time, value: -2.5 }]);
  assert.deepEqual(hourlyPoints(hourly, time, 1), [{ time, value: null }]);
});
