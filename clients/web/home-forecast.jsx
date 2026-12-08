import React, { useId, useState } from 'react';
import { outfitBand, weatherKind } from './home-conditions.js';
import { forecastHighlights, getForecastDays } from './forecast-days.js';
import { OverviewIcon } from './home-overview-charts.jsx';
import { overviewCopy } from './home-overview-copy.js';

const copy = {
  ru: {
    title: 'Прогноз на 7 дней', weather: 'Погода', air: 'Прогноз воздуха', today: 'Сегодня',
    missing: 'Нет данных', loading: 'Загружаем прогноз…', unavailable: 'Прогноз временно недоступен', retry: 'Повторить',
    synced: 'Прогноз обновлён',
    coldest: 'Самый холодный день', best: 'Лучший воздух', airMissing: 'Нет полного прогноза за сутки',
    airNote: 'Средний PM2.5 за сутки по модели CAMS. Метка «Лучший воздух» показывает наименьшее значение среди доступных дней.',
    source: 'Источник: Open-Meteo', uncertainty: 'Модельный прогноз может измениться. Интервалы неопределённости недоступны.',
    sunrise: 'Восход', sunset: 'Закат', wind: 'Максимальный ветер', precipitation: 'Осадки за сутки',
    probability: 'Вероятность осадков', outfit: 'Что надеть днём', mm: 'мм',
    range: (max, min) => `${max} / ${min} °C`,
  },
  'uz-Latn': {
    title: '7 kunlik prognoz', weather: 'Ob-havo', air: 'Havo sifati prognozi', today: 'Bugun',
    missing: 'Ma’lumot yo‘q', loading: 'Prognoz yuklanmoqda…', unavailable: 'Prognoz vaqtincha mavjud emas', retry: 'Qayta urinish',
    synced: 'Prognoz yangilandi',
    coldest: 'Eng sovuq kun', best: 'Eng toza havo', airMissing: 'To‘liq sutkalik prognoz yo‘q',
    airNote: 'CAMS modeli bo‘yicha sutkalik o‘rtacha PM2.5. «Eng toza havo» belgisi prognoz mavjud kunlardagi eng past qiymatni ko‘rsatadi.',
    source: 'Manba: Open-Meteo', uncertainty: 'Model prognozi o‘zgarishi mumkin. Noaniqlik oraliqlari mavjud emas.',
    sunrise: 'Quyosh chiqishi', sunset: 'Quyosh botishi', wind: 'Eng kuchli shamol', precipitation: 'Sutkalik yog‘in',
    probability: 'Yog‘in ehtimoli', outfit: 'Kunduzi nima kiyish kerak', mm: 'mm',
    range: (max, min) => `${max} / ${min} °C`,
  },
  en: {
    title: '7-day forecast', weather: 'Weather', air: 'Air forecast', today: 'Today',
    missing: 'No data', loading: 'Loading forecast…', unavailable: 'Forecast temporarily unavailable', retry: 'Retry',
    synced: 'Forecast updated',
    coldest: 'Coldest day', best: 'Best air', airMissing: 'No full-day forecast',
    airNote: 'Daily mean PM2.5 from the CAMS model. “Best air” marks the lowest value among days with available forecasts.',
    source: 'Source: Open-Meteo', uncertainty: 'Model forecasts can change. Uncertainty intervals are unavailable.',
    sunrise: 'Sunrise', sunset: 'Sunset', wind: 'Maximum wind', precipitation: 'Daily precipitation',
    probability: 'Chance of precipitation', outfit: 'What to wear during the day', mm: 'mm',
    range: (max, min) => `${max} / ${min} °C`,
  },
  'uz-Cyrl': {
    title: '7 кунлик прогноз', weather: 'Об-ҳаво', air: 'Ҳаво сифати прогнози', today: 'Бугун',
    missing: 'Маълумот йўқ', loading: 'Прогноз юкланмоқда…', unavailable: 'Прогноз вақтинча мавжуд эмас', retry: 'Қайта уриниш',
    synced: 'Прогноз янгиланди',
    coldest: 'Энг совуқ кун', best: 'Энг тоза ҳаво', airMissing: 'Тўлиқ суткалик прогноз йўқ',
    airNote: 'CAMS модели бўйича суткалик ўртача PM2.5. «Энг тоза ҳаво» белгиси прогноз мавжуд кунлардаги энг паст қийматни кўрсатади.',
    source: 'Манба: Open-Meteo', uncertainty: 'Модель прогнози ўзгариши мумкин. Ноаниқлик оралиқлари мавжуд эмас.',
    sunrise: 'Қуёш чиқиши', sunset: 'Қуёш ботиши', wind: 'Энг кучли шамол', precipitation: 'Суткалик ёғин',
    probability: 'Ёғин эҳтимоли', outfit: 'Кундузи нима кийиш керак', mm: 'мм',
    range: (max, min) => `${max} / ${min} °C`,
  },
};

const forecastSources = { weather: 'https://open-meteo.com/en/docs', air: 'https://open-meteo.com/en/docs/air-quality-api' };
const tabNames = ['weather', 'air'];
const zone = 'Asia/Tashkent';

function formatForecast(locale) {
  return {
    weekday: new Intl.DateTimeFormat(locale, { timeZone: zone, weekday: 'short' }).format,
    date: new Intl.DateTimeFormat(locale, { timeZone: zone, day: 'numeric', month: 'short' }).format,
    time: new Intl.DateTimeFormat(locale, { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format,
    number: new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format,
    percent: new Intl.NumberFormat(locale, { style: 'percent' }).format,
  };
}

function TileDate({ day, format, t }) {
  return <>
    <span className="forecast-weekday">{day.today ? t.today : format.weekday(day.start)}</span>
    <time className="forecast-date" dateTime={day.date}>{format.date(day.start)}</time>
  </>;
}

function WeatherTile({ day, t, overview, format, coldest, expanded, controls, buttonId, onSelect }) {
  const weather = day.weather;
  const kind = weatherKind(weather?.code);
  const value = number => Number.isFinite(number) ? format.number(number) : '—';
  const hasRange = Number.isFinite(weather?.max) || Number.isFinite(weather?.min);
  const rain = weather?.rainChance;
  return (
    <button type="button" className="forecast-tile" id={buttonId} data-today={day.today}
      disabled={!weather} aria-expanded={expanded} aria-controls={controls} onClick={onSelect}>
      <TileDate day={day} format={format} t={t} />
      <OverviewIcon name={kind} className="forecast-icon" label={overview.weatherKinds[kind]} />
      <span className="forecast-temps">{hasRange ? t.range(value(weather.max), value(weather.min)) : t.missing}</span>
      {Number.isFinite(rain) && rain >= 0 && rain <= 100 && (
        <span className="forecast-rain"><OverviewIcon name="droplet" label={t.probability} />{format.percent(rain / 100)}</span>
      )}
      {coldest && <span className="forecast-badge" data-badge="coldest">{t.coldest}</span>}
    </button>
  );
}

function AirTile({ day, t, overview, format, best }) {
  const air = day.air;
  return (
    <div className="forecast-tile" data-today={day.today} data-category={air?.category}>
      <TileDate day={day} format={format} t={t} />
      {air ? (
        <>
          <span className="forecast-temps">{format.number(air.pm25)} {overview.airUnit}</span>
          <span className="forecast-air-status"><span className="forecast-air-dot" aria-hidden="true" />{overview.airCategories[air.category][0]}</span>
        </>
      ) : <span className="forecast-empty">{t.airMissing}</span>}
      {best && <span className="forecast-badge" data-badge="best">{t.best}</span>}
    </div>
  );
}

function DayDetails({ id, buttonId, day, t, overview, format }) {
  const weather = day?.weather;
  const value = (number, unit) => Number.isFinite(number) ? `${format.number(number)} ${unit}` : t.missing;
  const time = number => Number.isFinite(number)
    ? <time dateTime={new Date(number).toISOString()}>{format.time(number)}</time> : t.missing;
  const band = outfitBand(weather?.apparentMax);
  return (
    <div className="forecast-day-details" id={id} role="region" hidden={!weather} aria-labelledby={buttonId}>
      {weather && (
        <>
          <h3>{format.date(day.start)}</h3>
          <dl>
            <div><dt>{t.sunrise}</dt><dd>{time(weather.sunrise)}</dd></div>
            <div><dt>{t.sunset}</dt><dd>{time(weather.sunset)}</dd></div>
            <div><dt>{t.wind}</dt><dd>{value(weather.windMax, overview.windUnit)}</dd></div>
            <div><dt>{t.precipitation}</dt><dd>{value(weather.precipitation, t.mm)}</dd></div>
          </dl>
          <p><strong>{t.outfit}</strong> <span>{band ? overview.outfits[band] : t.missing}</span></p>
        </>
      )}
    </div>
  );
}

export function ForecastCalendar({ locale, now, weather, air }) {
  const id = useId();
  const [tab, setTab] = useState('weather');
  const [selectedDate, setSelectedDate] = useState(null);
  const t = copy[locale] ?? copy.ru;
  const overview = overviewCopy[locale] ?? overviewCopy.ru;
  const format = formatForecast(locale);
  const days = getForecastDays(now, weather.data?.daily, air.data?.hourly);
  const { coldest, bestAir } = forecastHighlights(days);
  const selected = days.find(day => day.date === selectedDate);
  const detailsId = id + '-day-details';
  const dayButtonId = date => id + '-weather-' + date;
  const sources = { weather, air };

  function navigateTabs(event) {
    const index = tabNames.indexOf(tab);
    const destinations = { ArrowLeft: 1 - index, ArrowRight: 1 - index, Home: 0, End: 1 };
    if (!Object.hasOwn(destinations, event.key)) return;
    event.preventDefault();
    const next = destinations[event.key];
    setTab(tabNames[next]);
    event.currentTarget.querySelectorAll('[role="tab"]')[next]?.focus();
  }

  return (
    <section className="home-forecast wrap" aria-labelledby={id + '-title'}>
      <h2 id={id + '-title'}>{t.title}</h2>
      <div className="forecast-tabs" role="tablist" aria-label={t.title} onKeyDown={navigateTabs}>
        {tabNames.map(name => (
          <button type="button" role="tab" key={name} id={id + '-' + name}
            aria-selected={name === tab} aria-controls={id + '-panel-' + name}
            tabIndex={name === tab ? 0 : -1} onClick={() => setTab(name)}>{t[name]}</button>
        ))}
      </div>
      {tabNames.map(name => {
        const state = sources[name];
        return (
          <div key={name} role="tabpanel" id={id + '-panel-' + name} aria-labelledby={id + '-' + name}
            hidden={name !== tab} tabIndex={0}>
            <p className="overview-data-status" role="status" aria-live="polite" aria-atomic="true">
              {t[name]}. {state.data ? t.synced : state.loading ? t.loading : t.unavailable}
            </p>
            {!state.data ? (
              <div className="forecast-empty">
                <p>{state.loading ? t.loading : t.unavailable}</p>
                {!state.loading && <button className="button secondary" type="button" onClick={event => {
                  event.currentTarget.closest('[role="tabpanel"]')?.focus({ preventScroll: true });
                  state.retry();
                }}>{t.retry}</button>}
              </div>
            ) : (
              <>
                <ul className="forecast-tiles" role="list">
                  {days.map(day => <li key={day.date}>
                    {name === 'weather'
                      ? <WeatherTile day={day} t={t} overview={overview} format={format} coldest={day.date === coldest}
                        expanded={selected?.date === day.date && Boolean(day.weather)} controls={detailsId}
                        buttonId={dayButtonId(day.date)}
                        onSelect={() => setSelectedDate(value => value === day.date ? null : day.date)} />
                      : <AirTile day={day} t={t} overview={overview} format={format} best={day.date === bestAir} />}
                  </li>)}
                </ul>
                {name === 'weather' && (
                  <DayDetails id={detailsId} buttonId={selected ? dayButtonId(selected.date) : undefined}
                    day={selected} t={t} overview={overview} format={format} />
                )}
                <p className="forecast-source">
                  {name === 'air' && <>{t.airNote}{' '}</>}
                  {t.uncertainty}{' '}<a href={forecastSources[name]}>{t.source}</a>
                </p>
              </>
            )}
          </div>
        );
      })}
    </section>
  );
}
