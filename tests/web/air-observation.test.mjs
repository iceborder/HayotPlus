import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeObservation, freshnessDelay, FRESHNESS_WINDOW_MS } from '../../clients/web/air-observation.js';

const NOW = Date.parse('2026-12-02T08:00:00Z');
const contract = {
  district: 'tashkent-demo', synthetic: true, freshness: 'fresh', aqi: null, forecast: null,
  observation: {
    id: 1, kind: 'observation', pollutant: 'PM2.5', value: '18.5', unit: 'µg/m³', averaging_minutes: 60,
    observed_at: '2026-12-02T07:10:00Z', source: 'synthetic-fixture', station: 'demo-station', quality: 'synthetic',
  },
};
const withObservation = change => ({ ...contract, observation: { ...contract.observation, ...change } });

test('contract payload keeps value, unit, source, station, quality and server freshness', () => {
  const view = describeObservation(contract, NOW);
  assert.equal(view.present, true);
  assert.equal(view.value, '18.5');
  assert.equal(view.unit, 'µg/m³');
  assert.equal(view.source, 'synthetic-fixture');
  assert.equal(view.station, 'demo-station');
  assert.equal(view.quality, 'synthetic');
  assert.equal(view.freshness, 'fresh');
  assert.equal(view.observedAt.toISOString(), '2026-12-02T07:10:00.000Z');
  assert.equal(view.boundaryIn, FRESHNESS_WINDOW_MS - 50 * 60 * 1000);
});

test('ФВ-033: zero is a reading, a missing observation is not', () => {
  assert.equal(describeObservation(withObservation({ value: '0.0' }), NOW).present, true);
  assert.equal(describeObservation(withObservation({ value: '0.0' }), NOW).value, '0.0');
  assert.equal(describeObservation(withObservation({ value: 0 }), NOW).value, '0');
  for (const payload of [{ ...contract, observation: null }, {}, null, undefined, 'text', [], { observation: 'text' }]) {
    const view = describeObservation(payload, NOW);
    assert.equal(view.present, false, JSON.stringify(payload));
    assert.equal(view.freshness, 'unavailable');
  }
});

test('a value without a unit, or an empty value, is not shown as a reading', () => {
  assert.equal(describeObservation(withObservation({ unit: '' }), NOW).present, false);
  assert.equal(describeObservation(withObservation({ value: '' }), NOW).present, false);
  assert.equal(describeObservation(withObservation({ value: '   ' }), NOW).present, false);
  assert.equal(describeObservation(withObservation({ value: Number.NaN }), NOW).present, false);
  assert.equal(describeObservation(withObservation({ value: null }), NOW).present, false);
});

test('ФВ-035: without a valid time the freshness is unknown and nothing is scheduled', () => {
  for (const observed_at of [undefined, '', 'not-a-date', 123456]) {
    const view = describeObservation(withObservation({ observed_at }), NOW);
    assert.equal(view.present, true);
    assert.equal(view.freshness, 'unknown');
    assert.equal(view.observedAt, null);
    assert.equal(view.boundaryIn, null);
    assert.equal(freshnessDelay(view), null);
  }
  assert.equal(describeObservation({ ...contract, freshness: 'stale', observation: { ...contract.observation, observed_at: undefined } }, NOW).freshness, 'unknown');
});

test('ФВ-036: a missing station stays empty so the row is omitted', () => {
  assert.equal(describeObservation(withObservation({ station: undefined }), NOW).station, '');
  assert.equal(describeObservation(withObservation({ station: '  ' }), NOW).station, '');
  assert.equal(describeObservation(withObservation({ station: 'other' }), NOW).station, 'other');
});

test('an unexpected server freshness is not presented as fresh or stale', () => {
  assert.equal(describeObservation({ ...contract, freshness: 'live' }, NOW).freshness, 'unknown');
  assert.equal(describeObservation({ ...contract, freshness: undefined }, NOW).freshness, 'unknown');
  assert.equal(describeObservation({ ...contract, freshness: 'unavailable' }, NOW).freshness, 'unknown');
});

test('ФВ-034: a fresh observation schedules one new request around the boundary', () => {
  const soon = describeObservation(contract, NOW);
  assert.ok(freshnessDelay(soon) > 40 * 60 * 1000 && freshnessDelay(soon) <= FRESHNESS_WINDOW_MS - 50 * 60 * 1000 + 1000);
  assert.equal(freshnessDelay(describeObservation({ ...contract, freshness: 'stale' }, NOW)), null);
  assert.equal(freshnessDelay(describeObservation(null, NOW)), null);
  const passed = describeObservation(contract, NOW + FRESHNESS_WINDOW_MS);
  assert.equal(passed.freshness, 'fresh');   // the server verdict is kept; the client only re-asks
  assert.equal(freshnessDelay(passed), null);
  const farFuture = describeObservation(withObservation({ observed_at: '2099-01-01T00:00:00Z' }), NOW);
  assert.equal(freshnessDelay(farFuture), null);
});
