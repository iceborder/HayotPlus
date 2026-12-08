import { tashkentModelTime } from './home-environment.js';

export const WHO_PM25_DAILY = 15;
const hourMs = 3_600_000;
const windowHours = 24;
const particulateValues = values => values.map(value => value < 0 ? null : value);

// US EPA 24-hour PM2.5 breakpoints. The last band extends beyond AQI 500.
const pm25Breakpoints = [
  [0, 9, 0, 50, 'good'],
  [9.1, 35.4, 51, 100, 'moderate'],
  [35.5, 55.4, 101, 150, 'sensitive'],
  [55.5, 125.4, 151, 200, 'unhealthy'],
  [125.5, 225.4, 201, 300, 'very-unhealthy'],
  [225.5, 325.4, 301, 500, 'hazardous'],
];

export function pm25ToAqi(pm25) {
  if (!Number.isFinite(pm25) || pm25 < 0) return null;
  const concentration = Math.trunc(pm25 * 10) / 10;
  const [low, high, indexLow, indexHigh, category] = pm25Breakpoints.find(band => concentration <= band[1])
    ?? pm25Breakpoints.at(-1);
  return {
    index: Math.round(indexLow + (concentration - low) * (indexHigh - indexLow) / (high - low)),
    category,
  };
}

function hourlyWindow(hourly, metric, start) {
  const valuesByHour = new Map();
  const times = Array.isArray(hourly?.time) ? hourly.time : [];
  times.forEach((time, index) => {
    const timestamp = tashkentModelTime(time);
    const value = hourly[metric]?.[index];
    if (timestamp >= start && timestamp < start + windowHours * hourMs && Number.isFinite(value)) {
      valuesByHour.set(timestamp, value);
    }
  });
  return Array.from({ length: windowHours }, (_, index) => valuesByHour.get(start + index * hourMs) ?? null);
}

export function airHistory(hourly, modelTime) {
  const end = Math.floor(modelTime / hourMs) * hourMs;
  const values = particulateValues(hourlyWindow(hourly, 'pm2_5', end - windowHours * hourMs));
  // A missing modeled hour is a gap, not a zero or an inferred concentration.
  const complete = values.every(Number.isFinite);
  const average = complete ? values.reduce((total, value) => total + value, 0) / windowHours : null;
  // Avoid summation noise at an exact EPA breakpoint. Open-Meteo PM values have one decimal.
  const aqi = average === null ? null : pm25ToAqi(Number(average.toFixed(8)));
  return { values, average, aqi };
}

export function temperatureForecast(hourly, now) {
  return hourlyWindow(hourly, 'temperature_2m', Math.ceil(now / hourMs) * hourMs);
}

export function pm25Forecast(hourly, now) {
  const start = Math.ceil(now / hourMs) * hourMs;
  return { start, values: particulateValues(hourlyWindow(hourly, 'pm2_5', start)) };
}

export function outfitBand(temperature) {
  if (!Number.isFinite(temperature)) return null;
  if (temperature < -10) return 'freezing';
  if (temperature < 0) return 'cold';
  if (temperature < 10) return 'cool';
  if (temperature < 20) return 'mild';
  return temperature <= 30 ? 'warm' : 'hot';
}

export function weatherKind(code) {
  if (code === 0) return 'clear';
  if ([1, 2, 3].includes(code)) return 'cloudy';
  if ([45, 48].includes(code)) return 'fog';
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'rain';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'snow';
  if ([95, 96, 97, 99].includes(code)) return 'thunderstorm';
  return null;
}
