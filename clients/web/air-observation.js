// Pure description of the /api/v1/air/current payload for the observation card (ФВ-031…040).
// The contract (backend/openapi.yaml, Air and Observation schemas) is the only source of
// fields: value, unit, observed_at, source, station, quality and the server freshness.
// A damaged or incomplete payload never throws and never produces "undefined" or "NaN" text.

// The contract states: "A sample aged 90 minutes or more is stale." The server decides
// freshness; the client only uses the boundary to request the observation again.
export const FRESHNESS_WINDOW_MS = 90 * 60 * 1000;
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

function text(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : '';
}

export function describeObservation(payload, now = Date.now()) {
  const view = {
    present: false,      // a value with a unit is available (ФВ-033: 0 is a value, null is not)
    freshness: 'unavailable', // fresh | stale | unknown | unavailable
    value: '',
    unit: '',
    source: '',          // ФВ-031
    station: '',         // ФВ-036: rendered only when present
    quality: '',         // ФВ-037
    district: '',
    observedAt: null,    // Date or null (ФВ-035)
    boundaryIn: null,    // milliseconds until the observation ages past the window (ФВ-034)
  };
  if (!payload || typeof payload !== 'object') return view;
  view.district = text(payload.district);
  const observation = payload.observation;
  if (!observation || typeof observation !== 'object') return view;

  const value = observation.value;
  const hasValue = typeof value === 'number' ? Number.isFinite(value) : text(value) !== '';
  const unit = text(observation.unit);
  if (!hasValue || !unit) return view;   // value and unit are mandatory; without both there is no reading

  view.present = true;
  view.value = typeof value === 'number' ? String(value) : text(value);
  view.unit = unit;
  view.source = text(observation.source);
  view.station = text(observation.station);
  view.quality = text(observation.quality);

  const observedAt = typeof observation.observed_at === 'string' ? Date.parse(observation.observed_at) : NaN;
  if (Number.isFinite(observedAt)) {
    view.observedAt = new Date(observedAt);
    view.boundaryIn = observedAt + FRESHNESS_WINDOW_MS - now;
  }
  if (view.observedAt && (payload.freshness === 'fresh' || payload.freshness === 'stale')) {
    view.freshness = payload.freshness;
  } else {
    view.freshness = 'unknown';   // no valid time or no server verdict: freshness cannot be claimed
  }
  return view;
}

// Schedules a new request when a fresh observation is about to cross the 90-minute boundary.
export function freshnessDelay(view) {
  if (!view.present || view.freshness !== 'fresh' || view.boundaryIn === null) return null;
  const wait = Math.ceil(view.boundaryIn) + 1000;
  return wait > 0 && wait < MAX_TIMEOUT_MS ? wait : null;
}
