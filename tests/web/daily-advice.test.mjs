import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getDailyAdvice } from '../../clients/web/daily-advice.js';

const hour = 3_600_000;
const modelHour = Date.parse('2026-12-04T18:00:00Z');
const now = modelHour + 12 * 60_000;
const wallTime = value => new Date(value + 5 * hour).toISOString().slice(0, 16);

function weather({ temperature = -3, wind = 31, probability = 55, code = 73, referenceTime = now } = {}) {
  return {
    referenceTime,
    current: { time: wallTime(modelHour), apparent_temperature: temperature, wind_speed_10m: wind },
    daily: { time: ['2026-12-04', '2026-12-05'], precipitation_probability_max: [probability, 1], weather_code: [code, 0] },
  };
}

function air(past = 55.5, future = Array(24).fill(19)) {
  return {
    referenceTime: now,
    current: { time: wallTime(modelHour) },
    hourly: {
      time: Array.from({ length: 49 }, (_, index) => wallTime(modelHour + (index - 24) * hour)),
      pm2_5: [...Array(24).fill(past), 0, ...future],
    },
  };
}

test('sensitive air and strong wind have priority ahead of clothing and precipitation', () => {
  const items = getDailyAdvice(weather(), air());
  assert.deepEqual(items.map(item => item.id), ['air', 'wind', 'outfit', 'snow', 'lowest-pm25']);
  assert.equal(items[0].category, 'unhealthy');
  assert.equal(items[2].band, 'cold');
});

test('clothing boundaries, 50% precipitation, 30 km/h and Tashkent midnight are handled', () => {
  for (const [temperature, band] of [[-11,'freezing'],[-10,'cold'],[0,'cool'],[10,'mild'],[20,'warm'],[30,'warm'],[31,'hot']]) {
    const items = getDailyAdvice(weather({ temperature, probability: 50, wind: 30 }), null);
    assert.deepEqual(items, [{ id: 'outfit', icon: 'coat', band }]);
  }
  assert.ok(getDailyAdvice(weather({ code: 61 }), null).find(item => item.id === 'rain'));
  assert.ok(!getDailyAdvice(weather({ referenceTime: now + hour }), null).find(item => item.id === 'snow'));
});

test('next 24 full hours exclude the current partial hour and use earliest of two identical minima', () => {
  const future = Array(24).fill(49);
  future[1] = 45;
  future[2] = 45;
  const items = getDailyAdvice(null, air(18.5, future));
  assert.deepEqual(items.at(-1), {
    id: 'lowest-pm25', icon: 'clock', startsAt: modelHour + 2 * hour, endsAt: modelHour + 3 * hour, value: 45,
  });
  assert.equal(items[0].category, 'moderate');
});

test('each air category remains explicit and unavailable data yields no invented advice', () => {
  for (const [value, category] of [[0,'good'],[18.5,'moderate'],[45,'sensitive'],[75,'unhealthy'],[170,'very-unhealthy'],[260,'hazardous']]) {
    assert.equal(getDailyAdvice(null, air(value))[0].category, category);
  }
  const future = Array(24).fill(49);
  future[2] = null;
  assert.deepEqual(getDailyAdvice(null, air(null, future)), []);
  assert.deepEqual(getDailyAdvice(null, null), []);
});
