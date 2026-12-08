import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canEnableAirAlerts, stricterAdviceCategory } from '../../clients/web/daily-advice.js';
import { selectForegroundAlert } from '../../clients/web/home-broadcast-alerts.js';

const noon = Date.parse('2026-12-04T07:00:00Z');
const eligible = (id, fields = {}) => ({
  id, state: 'approved', synthetic: false, original_text: 'Original approved message',
  valid_until: '2026-12-05T00:00:00Z', ...fields,
});

test('health settings change advice by one step without changing notification eligibility', () => {
  assert.equal(stricterAdviceCategory('good', true), 'moderate');
  assert.equal(stricterAdviceCategory('moderate', true), 'sensitive');
  assert.equal(stricterAdviceCategory('very-unhealthy', true), 'hazardous');
  assert.equal(stricterAdviceCategory('hazardous', true), 'hazardous');
  assert.equal(stricterAdviceCategory('good', false), 'good');
  assert.equal(stricterAdviceCategory(undefined, true), null);
  assert.equal(canEnableAirAlerts('moderate'), false);
  assert.equal(canEnableAirAlerts('sensitive'), true);
});

test('browser delivery uses approved, real and active messages and keeps the original text', () => {
  const value = selectForegroundAlert([
    eligible(1, { synthetic: true }), eligible(2, { state: 'draft' }),
    eligible(3, { valid_until: '2026-12-04T06:59:00Z' }), eligible(4),
  ], noon);
  assert.equal(value.alert.id, 4);
  assert.equal(value.alert.original_text, 'Original approved message');
  assert.deepEqual(value.nextLedger, { day: '2026-12-04', delivered: ['4'] });
  assert.equal(selectForegroundAlert([eligible(4)], noon, value.nextLedger), null);
});

test('browser delivery respects the Tashkent quiet hours and three-per-day cap', () => {
  const alerts = [eligible(1), eligible(2), eligible(3), eligible(4)];
  const ledger = { day: '2026-12-04', delivered: ['1', '2', '3'] };
  assert.equal(selectForegroundAlert(alerts, noon, ledger), null);
  assert.equal(selectForegroundAlert(alerts, Date.parse('2026-12-04T17:00:00Z')), null);
  assert.equal(selectForegroundAlert(alerts, Date.parse('2026-12-04T01:59:00Z')), null);
  assert.equal(selectForegroundAlert(alerts, Date.parse('2026-12-04T02:00:00Z')).alert.id, 1);
});
