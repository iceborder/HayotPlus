import { airHistory } from './home-conditions.js';
import { tashkentModelTime } from './home-environment.js';

const dayMs = 86_400_000;
const tashkentOffset = 5 * 3_600_000;
const localDateKey = instant => new Date(instant + tashkentOffset).toISOString().slice(0, 10);

export function getForecastDays(now, daily, hourlyAir) {
  const today = tashkentModelTime(localDateKey(now) + 'T00:00');
  const dailyDates = Array.isArray(daily?.time) ? daily.time : [];
  return Array.from({ length: 7 }, (_, index) => {
    const start = today + index * dayMs;
    const date = localDateKey(start);
    const weatherIndex = dailyDates.indexOf(date);
    const weather = weatherIndex < 0 ? null : {
      min: daily.temperature_2m_min?.[weatherIndex],
      max: daily.temperature_2m_max?.[weatherIndex],
      apparentMax: daily.apparent_temperature_max?.[weatherIndex],
      code: daily.weather_code?.[weatherIndex],
      rainChance: daily.precipitation_probability_max?.[weatherIndex],
      precipitation: daily.precipitation_sum?.[weatherIndex],
      windMax: daily.wind_speed_10m_max?.[weatherIndex],
      sunrise: tashkentModelTime(daily.sunrise?.[weatherIndex]),
      sunset: tashkentModelTime(daily.sunset?.[weatherIndex]),
    };
    const history = hourlyAir ? airHistory(hourlyAir, start + dayMs) : null;
    const air = history?.aqi ? { pm25: history.average, category: history.aqi.category } : null;
    const airHours = history?.values.filter(Number.isFinite).length ?? 0;
    return { date, start, today: index === 0, weather, air, airHours };
  });
}

function lowestDay(days, read) {
  let lowest;
  for (const day of days) {
    const value = read(day);
    if (Number.isFinite(value) && (!lowest || value < lowest.value)) lowest = { date: day.date, value };
  }
  return lowest?.date;
}

export function forecastHighlights(days) {
  return {
    coldest: lowestDay(days, day => day.weather?.min),
    bestAir: lowestDay(days, day => day.air?.pm25),
  };
}
