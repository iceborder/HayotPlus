import { airHistory, outfitBand, pm25Forecast, weatherKind } from './home-conditions.js';
import { homeEnvironmentTime } from './home-environment.js';

const hourMs = 3_600_000;
const sensitiveCategories = new Set(['sensitive', 'unhealthy', 'very-unhealthy', 'hazardous']);
const categories = ['good', 'moderate', ...sensitiveCategories];

export function stricterAdviceCategory(category, cautious) {
  const index = categories.indexOf(category);
  return index < 0 ? null : categories[Math.min(index + Number(Boolean(cautious)), categories.length - 1)];
}

export function canEnableAirAlerts(category) {
  return sensitiveCategories.has(category);
}

function weatherForToday(weather) {
  const daily = weather?.daily;
  const reference = weather.referenceTime ?? homeEnvironmentTime(weather);
  if (!Number.isFinite(reference) || !Array.isArray(daily?.time)) return null;
  const date = new Date(reference + 5 * hourMs).toISOString().slice(0, 10);
  const index = daily.time.indexOf(date);
  if (index < 0) return null;
  return {
    probability: daily.precipitation_probability_max?.[index],
    kind: weatherKind(daily.weather_code?.[index]),
  };
}

function lowestForecastHour(air, modelTime) {
  const { start, values } = pm25Forecast(air.hourly, air.referenceTime ?? modelTime);
  if (!values.every(Number.isFinite)) return null;
  const value = Math.min(...values);
  const startsAt = start + values.indexOf(value) * hourMs;
  return { id: 'lowest-pm25', icon: 'clock', startsAt, endsAt: startsAt + hourMs, value };
}

// Inputs are validated model responses with an optional explicit referenceTime in epoch milliseconds.
// Output contains translation keys and source values. No browser clock, network, storage or UI.
export function getDailyAdvice(weather, air, { cautious = false } = {}) {
  const items = [];
  const modelTime = homeEnvironmentTime(air);
  const category = air ? stricterAdviceCategory(airHistory(air.hourly, modelTime).aqi?.category, cautious) : null;
  const airAdvice = category ? { id: 'air', icon: 'air', category } : null;
  const airPriority = sensitiveCategories.has(category);
  if (airAdvice && airPriority) items.push(airAdvice);

  const wind = weather?.current?.wind_speed_10m;
  if (Number.isFinite(wind) && wind > 30) {
    items.push({ id: 'wind', icon: 'wind' });
  }
  const outfit = outfitBand(weather?.current?.apparent_temperature);
  if (outfit) items.push({ id: 'outfit', icon: 'coat', band: outfit });
  const today = weather ? weatherForToday(weather) : null;
  if (Number.isFinite(today?.probability) && today.probability > 50 && today.probability <= 100) {
    const snow = today.kind === 'snow';
    items.push(snow ? { id: 'snow', icon: 'snow' } : { id: 'rain', icon: 'umbrella' });
  }
  if (airAdvice && !airPriority) items.push(airAdvice);
  const lowest = air && lowestForecastHour(air, modelTime);
  if (lowest) items.push(lowest);
  return items;
}
