// Air Stage 3 — pure pollutant model for the /air page.
// Every category is computed only from the averaging window its reference requires:
// PM2.5 and PM10 follow the US EPA 24-hour breakpoints (D-42, µg/m³, truncation per
// EPA convention); NO₂, O₃, SO₂ and CO are compared with the WHO 2021 guideline
// levels (24 h: NO₂ 25, SO₂ 40, CO 4 mg/m³ = 4000 µg/m³; 8 h rolling: O₃ 100 µg/m³).
// The Stage 1 feed carries hourly series only for PM2.5/PM10, so the other pollutants
// stay neutral (current hour value, no invented category). Gaps are never filled.
import { airHistory } from './home-conditions.js';

export const WHO_GUIDELINES = { nitrogen_dioxide: 25, ozone: 100, sulphur_dioxide: 40, carbon_monoxide: 4000 };

// US EPA 24-hour PM10 breakpoints (µg/m³), upper bounds per category.
export const PM10_BREAKPOINTS = [[54, 'good'], [154, 'moderate'], [254, 'sensitive'], [354, 'unhealthy'], [424, 'very-unhealthy'], [Number.POSITIVE_INFINITY, 'hazardous']];

const hourMs = 3_600_000;

export function windowMean(hourly, metric, currentTime, windowHours = 24) {
  const times = Array.isArray(hourly?.time) ? hourly.time : [];
  if (!Number.isFinite(currentTime)) return null;
  const end = Math.floor(currentTime / hourMs) * hourMs;
  const byTime = new Map();
  times.forEach((time, index) => {
    const ms = Date.parse(`${time}:00+05:00`);
    const value = hourly[metric]?.[index];
    if (Number.isFinite(ms) && Number.isFinite(value) && value >= 0) byTime.set(ms, value);
  });
  const values = Array.from({ length: windowHours }, (_, index) => byTime.get(end - (windowHours - index) * hourMs) ?? null);
  const complete = values.every(Number.isFinite);
  if (!complete) return null;
  return values.reduce((total, value) => total + value, 0) / windowHours;
}

export function epaPm10Category(mean) {
  if (!Number.isFinite(mean) || mean < 0) return null;
  const value = Math.trunc(mean);
  return PM10_BREAKPOINTS.find(([limit]) => value <= limit)[1];
}

// Latest complete 8-hour rolling mean (WHO O₃ window); null when any hour is a gap.
export function ozone8hMean(hourly, currentTime) {
  return windowMean(hourly, 'ozone', currentTime, 8);
}

export function pollutantAssessment(id, hourly, currentTime, current) {
  const guideline = WHO_GUIDELINES[id];
  if (id === 'pm2_5') {
    const { average: mean, aqi } = airHistory(hourly, currentTime);
    return { mean, value: mean, averaging: mean === null ? 'unavailable' : 'mean24', category: aqi?.category ?? null, band: pollutantBand('pm2_5') };
  }
  if (id === 'pm10') {
    const mean = windowMean(hourly, 'pm10', currentTime, 24);
    return { mean, value: mean, averaging: mean === null ? 'unavailable' : 'mean24', category: epaPm10Category(mean), band: pollutantBand('pm10') };
  }
  const value = Number.isFinite(current) && current >= 0 ? current : null;
  if (id === 'ozone') {
    const mean = ozone8hMean(hourly, currentTime);
    return {
      mean, value: mean ?? value,
      averaging: mean !== null ? 'mean8' : value !== null ? 'current' : 'unavailable',
      category: mean === null ? null : mean <= guideline ? 'below' : 'above',
      band: mean !== null ? pollutantBand('ozone') : pollutantBand('neutral'),
    };
  }
  return {
    mean: null, value,
    averaging: value !== null ? 'current' : 'unavailable',
    category: null, // NO₂/SO₂/CO hourly series are not in the Stage 1 feed: neutral, no invented category
    band: pollutantBand('neutral'),
  };
}

// Tile mini-scales. Each pollutant uses its own reference, never the shared PM2.5
// band: PM2.5 — EPA 24 h breakpoints (0–325.5 µg/m³), PM10 — EPA 24 h breakpoints
// (0–604 µg/m³), O₃ with a complete 8 h mean — the WHO guideline (100) drawn to 2×.
// A neutral scale (NO₂/SO₂/CO without a full window, or O₃ without one) has no
// marker and no category claim. All units are µg/m³ (Open-Meteo current and hourly).
export const PM25_BAND_STOPS = [0, 9, 35.5, 55.5, 125.5, 225.5, 325.5];
export const PM10_BAND_STOPS = [0, 54, 154, 254, 354, 424, 604];
export const OZONE_BAND_STOPS = [0, 100, 200];

export function pollutantBand(id) {
  if (id === 'pm2_5') return { kind: 'epa', stops: PM25_BAND_STOPS };
  if (id === 'pm10') return { kind: 'epa', stops: PM10_BAND_STOPS };
  if (id === 'ozone') return { kind: 'who', stops: OZONE_BAND_STOPS };
  return { kind: 'neutral' };
}

export function bandPosition(stops, value) {
  if (!Array.isArray(stops) || !Number.isFinite(value) || value < 0) return null;
  const max = stops.at(-1);
  return Math.min(100, Math.round(Math.min(value, max) / max * 1000) / 10);
}

// Chart points: past hours (inclusive of the current hour) or future hours.
export function hourlyPoints(hourly, currentTime, count, direction = 'past', metric = 'pm2_5') {
  const times = Array.isArray(hourly?.time) ? hourly.time : [];
  if (!Number.isFinite(currentTime)) return null;
  const end = Math.floor(currentTime / hourMs) * hourMs;
  const byTime = new Map();
  times.forEach((time, index) => {
    const ms = Date.parse(`${time}:00+05:00`);
    if (Number.isFinite(ms)) byTime.set(ms, hourly[metric]?.[index] ?? null);
  });
  return Array.from({ length: count }, (_, index) => {
    const time = direction === 'past' ? end - (count - 1 - index) * hourMs : end + (index + 1) * hourMs;
    const value = byTime.get(time) ?? null;
    return { time, value: Number.isFinite(value) && (metric === 'apparent_temperature' || value >= 0) ? value : null };
  });
}
