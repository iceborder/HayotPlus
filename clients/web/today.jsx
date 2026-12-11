import React, { useState } from 'react';
import { airHistory, displayedTemperature, outfitBand, precipitationForecast, weatherKind } from './home-conditions.js';
import { tashkentModelTime } from './home-environment.js';
import { isEnvironmentReady, useHomeEnvironment } from './home-overview.jsx';
import { overviewCopy } from './home-overview-copy.js';
import { OverviewIcon, Sparkline } from './home-overview-charts.jsx';
import { EnvironmentHourHistory } from './environment-hour-history.jsx';
import './today.css';

const copy = {
  ru: {
    city: 'Ташкент', title: 'Сегодня', intro: 'Что надеть и чего ждать на улице.',
    outfit: 'Что надеть', air: 'Что в воздухе', rain: 'Нужен ли зонт?', sun: 'Солнце и УФ',
    airNote: 'PM2.5 — мелкие частицы, взвешенные в воздухе.', airLink: 'Подробнее о воздухе',
    currentPm: 'Текущая оценка PM2.5', airBasis: 'Справочная оценка по шкале US EPA за 24 часа',
    model: 'Оценка модели CAMS', forecast: 'Прогноз Open-Meteo', uvNote: 'Максимальный УФ-индекс за день',
    rainPeak: 'Максимальная вероятность до конца дня', rainLow: 'Вероятность осадков до конца дня ниже 50%.',
    rainHigh: 'Возьмите зонт или дождевик.', snow: 'Возьмите непромокаемую обувь.',
    rainUnavailable: 'Прогноз на остаток дня неполный. Максимум недоступен.',
    feelsBy: 'К 19:00 будет ощущаться как', coolerBy: n => `на ${n} °C прохладнее`,
    warmerBy: n => `на ${n} °C теплее`, sameFeels: 'без изменений',
    rainNext: 'Ближайшие часы', rainNoData: 'нет данных',
    hourChoice: 'Час выхода сегодня', hourPlaceholder: 'Выберите',
    hourNoData: 'нет данных', hourForecastNote: 'Температура и погода — прогноз Open-Meteo по Ташкенту.',
    uvPeakHour: 'Пик УФ по часам', uvSunrise: 'Восход', uvSunset: 'Закат', daylight: 'Световой день',
  },
  'uz-Latn': {
    city: 'Toshkent', title: 'Bugun', intro: 'Nima kiyish va tashqarida nimani kutish kerak.',
    outfit: 'Nima kiyish kerak', air: 'Havoda nima bor', rain: 'Soyabon kerakmi?', sun: 'Quyosh va UV',
    airNote: 'PM2.5 — havoda muallaq turgan mayda zarrachalar.', airLink: 'Havo haqida batafsil',
    currentPm: 'Joriy PM2.5 bahosi', airBasis: 'US EPA shkalasi bo‘yicha 24 soatlik ma’lumotnoma bahosi',
    model: 'CAMS modeli bahosi', forecast: 'Open-Meteo prognozi', uvNote: 'Kunlik eng yuqori UV indeksi',
    rainPeak: 'Kun oxirigacha eng yuqori ehtimol', rainLow: 'Kun oxirigacha yog‘in ehtimoli 50% dan past.',
    rainHigh: 'Soyabon yoki yomg‘irpo‘sh oling.', snow: 'Suv o‘tkazmaydigan oyoq kiyim kiying.',
    rainUnavailable: 'Kun oxirigacha prognoz to‘liq emas. Eng yuqori ehtimol noma’lum.',
    feelsBy: 'Soat 19:00 da his qilinadi', coolerBy: n => `${n} °C salqinroq bo‘ladi`,
    warmerBy: n => `${n} °C iliqroq bo‘ladi`, sameFeels: 'o‘zgarishsiz bo‘ladi',
    rainNext: 'Yaqin soatlar', rainNoData: 'ma’lumot yo‘q',
    hourChoice: 'Bugungi chiqish soati', hourPlaceholder: 'Tanlang',
    hourNoData: 'ma’lumot yo‘q', hourForecastNote: 'Harorat va ob-havo — Toshkent bo‘yicha Open-Meteo prognozi.',
    uvPeakHour: 'Soatlik UV cho‘qqisi', uvSunrise: 'Quyosh chiqishi', uvSunset: 'Quyosh botishi', daylight: 'Kunduz uzunligi',
  },
  'uz-Cyrl': {
    city: 'Тошкент', title: 'Бугун', intro: 'Нима кийиш ва ташқарида нимани кутиш керак.',
    outfit: 'Нима кийиш керак', air: 'Ҳавода нима бор', rain: 'Соябон керакми?', sun: 'Қуёш ва УБ',
    airNote: 'PM2.5 — ҳавода муаллақ турган майда заррачалар.', airLink: 'Ҳаво ҳақида батафсил',
    currentPm: 'Жорий PM2.5 баҳоси', airBasis: 'US EPA шкаласи бўйича 24 соатлик маълумотнома баҳоси',
    model: 'CAMS модели баҳоси', forecast: 'Open-Meteo прогнози', uvNote: 'Кунлик энг юқори УБ индекси',
    rainPeak: 'Кун охиригача энг юқори эҳтимол', rainLow: 'Кун охиригача ёғин эҳтимоли 50% дан паст.',
    rainHigh: 'Соябон ёки ёмғирпўш олинг.', snow: 'Сув ўтказмайдиган оёқ кийим кийинг.',
    rainUnavailable: 'Кун охиригача прогноз тўлиқ эмас. Энг юқори эҳтимол номаълум.',
    feelsBy: 'Соат 19:00 да ҳис қилинади', coolerBy: n => `${n} °C салқинроқ бўлади`,
    warmerBy: n => `${n} °C иликроқ бўлади`, sameFeels: 'ўзгаришсиз бўлади',
    rainNext: 'Яқин соатлар', rainNoData: 'маълумот йўқ',
    hourChoice: 'Бугунги чиқиш соати', hourPlaceholder: 'Танланг',
    hourNoData: 'маълумот йўқ', hourForecastNote: 'Ҳарорат ва об-ҳаво — Тошкент бўйича Open-Meteo прогнози.',
    uvPeakHour: 'Соатлик УБ чоққиси', uvSunrise: 'Қуёш чиқиши', uvSunset: 'Қуёш ботиши', daylight: 'Кундуз узунлиги',
  },
  en: {
    city: 'Tashkent', title: 'Today', intro: 'What to wear and what to expect outside.',
    outfit: 'What to wear', air: 'What’s in the air', rain: 'Do I need an umbrella?', sun: 'Sun and UV',
    airNote: 'PM2.5 means tiny particles suspended in the air.', airLink: 'More about air quality',
    currentPm: 'Current PM2.5 estimate', airBasis: '24-hour reference rating on the US EPA scale',
    model: 'CAMS model estimate', forecast: 'Open-Meteo forecast', uvNote: 'Highest UV index forecast today',
    rainPeak: 'Highest chance of precipitation through midnight', rainLow: 'The chance of precipitation stays below 50% through midnight.',
    rainHigh: 'Pack an umbrella or rain jacket.', snow: 'Wear waterproof shoes.',
    rainUnavailable: 'The forecast through midnight is incomplete. The maximum is unavailable.',
    feelsBy: 'By 19:00 it will feel like', coolerBy: n => `${n} °C cooler`,
    warmerBy: n => `${n} °C warmer`, sameFeels: 'no change',
    rainNext: 'Next hours', rainNoData: 'no data',
    hourChoice: 'Time to head out today', hourPlaceholder: 'Select',
    hourNoData: 'no data', hourForecastNote: 'Temperature and weather are the Open-Meteo forecast for Tashkent.',
    uvPeakHour: 'Hourly UV peak', uvSunrise: 'Sunrise', uvSunset: 'Sunset', daylight: 'Daylight duration',
  },
};

const hourMs = 3_600_000;
const timeZone = 'Asia/Tashkent';

// Open-Meteo hourly uv_index describes the hour ending at its timestamp:
// End marks run from 01:00 on this date to 00:00 on the next date.
// Require a value per hour and use the first interval when maxima tie.
function uvPeakHour(hourly, day) {
  if (!Array.isArray(hourly?.time)) return null;
  const midnight = tashkentModelTime(day + 'T00:00');
  const points = new Map();
  for (const [index, localTime] of hourly.time.entries()) {
    const end = tashkentModelTime(localTime);
    if (end > midnight && end <= midnight + 24 * hourMs) {
      if (points.has(end)) return null;
      points.set(end, index);
    }
  }
  if (points.size !== 24) return null;
  let peak = null;
  for (let end = midnight + hourMs; end <= midnight + 24 * hourMs; end += hourMs) {
    const value = hourly.uv_index?.[points.get(end)];
    if (!Number.isFinite(value) || value < 0) return null;
    if (!peak || value > peak.value) peak = { value, end };
  }
  return peak?.value > 0 ? peak : null;
}

function feelsAtNineteen(hourly, now, day) {
  const hour = day + 'T19:00';
  if (now >= tashkentModelTime(hour) || !Array.isArray(hourly?.time)) return null;
  const index = hourly.time.indexOf(hour);
  const value = hourly.apparent_temperature?.[index];
  return Number.isFinite(value) ? value : null;
}

function departureForecast(hourly, now, day) {
  if (!Array.isArray(hourly?.time) || hourly.time.length === 0) return [];
  const midnight = tashkentModelTime(day + 'T00:00');
  const byHour = new Map(hourly.time.map((value, index) => [tashkentModelTime(value), index]));
  const choices = [];
  for (let ms = Math.floor(now / hourMs) * hourMs + hourMs; ms < midnight + 24 * hourMs; ms += hourMs) {
    const index = byHour.get(ms);
    const temp = hourly.temperature_2m?.[index];
    choices.push({ ms, temp: Number.isFinite(temp) ? temp : null, kind: weatherKind(hourly.weather_code?.[index]) });
  }
  return choices;
}

function Card({ name, title, icon, children, source, link }) {
  return <article className="today-card" data-topic={name} tabIndex={-1} aria-labelledby={'today-' + name}>
    <div className="today-card-heading">
      <span className="today-icon"><OverviewIcon name={icon} /></span>
      <h2 id={'today-' + name}>{title}</h2>
    </div>
    <div className="today-card-content" role="status">{children}</div>
    <footer className="today-card-footer">{source}{link}</footer>
  </article>;
}

function DaylightTime({ title, localTime, format }) {
  return <li><span>{title}</span><span><time dateTime={localTime + ':00+05:00'}>
    {format(tashkentModelTime(localTime))}
  </time></span></li>;
}

function formatDaylight(totalMinutes, locale) {
  const durationUnit = unit => new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'short' });
  return `${durationUnit('hour').format(Math.floor(totalMinutes / 60))} ${durationUnit('minute').format(totalMinutes % 60)}`;
}

export function Today({ locale }) {
  const [departureHour, setDepartureHour] = useState('');
  const t = copy[locale] ?? copy.ru;
  const common = overviewCopy[locale] ?? overviewCopy.ru;
  const { air, weather, now, retryAir, retryWeather } = useHomeEnvironment(true);
  const currentAir = isEnvironmentReady(air, now) ? air.data.current : null;
  const airSummary = currentAir ? airHistory(air.data.hourly, air.timestamp) : null;
  const aqi = airSummary?.aqi;
  const weatherModel = isEnvironmentReady(weather, now) ? weather.data : null;
  const currentWeather = weatherModel?.current;
  const localDay = new Date(now + 5 * hourMs).toISOString().slice(0, 10);
  const dayIndex = weatherModel?.daily?.time?.indexOf(localDay);
  const uv = weatherModel?.daily?.uv_index_max?.[dayIndex];
  const hasDailyUv = Number.isFinite(uv) && uv >= 0;
  const { peak: rain, intervals: rainNext } = precipitationForecast(weatherModel?.hourly, now, localDay);
  const outfit = outfitBand(currentWeather?.apparent_temperature);
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });
  const time = new Intl.DateTimeFormat(locale, { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const date = new Intl.DateTimeFormat(locale, { timeZone, weekday: 'long', day: 'numeric', month: 'long' });
  const tempNumber = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const signedNumber = new Intl.NumberFormat(locale, { maximumFractionDigits: 2, signDisplay: 'exceptZero' });
  const temperature = (value, formatter = tempNumber) => {
    const display = displayedTemperature(value);
    return display === null ? t.hourNoData : formatter.format(display) + ' °C';
  };
  const evening = weatherModel ? feelsAtNineteen(weatherModel.hourly, now, localDay) : null;
  const eveningDiff = evening !== null && Number.isFinite(currentWeather?.apparent_temperature)
    ? displayedTemperature(displayedTemperature(evening) - displayedTemperature(currentWeather.apparent_temperature)) : null;
  const forecast = <small>{t.forecast}</small>;
  const uvPeak = weatherModel ? uvPeakHour(weatherModel.hourly, localDay) : null;
  const daylightTime = field => {
    const local = weatherModel?.daily?.[field]?.[dayIndex];
    return typeof local === 'string' && local.startsWith(localDay + 'T') && Number.isFinite(tashkentModelTime(local))
      ? local : null;
  };
  const sunrise = daylightTime('sunrise');
  const sunset = daylightTime('sunset');
  const daylightMinutes = (tashkentModelTime(sunset) - tashkentModelTime(sunrise)) / 60_000;
  const walkChoices = departureForecast(weatherModel?.hourly, now, localDay);
  const departure = walkChoices.find(({ ms }) => String(ms) === departureHour);
  const stateText = state => state.status === 'loading' ? common.loading : common.unavailable;
  const weatherStale = weather.status === 'error' || weather.status === 'expired';
  const airStale = air.status === 'error' || air.status === 'expired';
  // Retry stays hidden while its request runs; it also appears on a failed
  // background refresh that still shows the previous data.
  const weatherRetryVisible = !weather.refreshing && (weatherStale || weather.refreshFailed);
  const airRetryVisible = !air.refreshing && (airStale || air.refreshFailed);
  const refreshMarker = state => state.status === 'ready' && (state.refreshing || state.refreshFailed)
    ? <p className="today-detail">{state.refreshing ? common.refreshOngoing : common.refreshFailed}</p>
    : null;
  const retryButton = (title, onClick) => <button type="button" className="button secondary today-retry-card"
    aria-label={`${common.retry} · ${title}`}
    onClick={event => {
      onClick();
      event.currentTarget.closest('article')?.focus({ preventScroll: true });
    }}>{common.retry}</button>;

  return <section className="today" aria-labelledby="today-title">
    <div className="today-scene" aria-hidden="true"><div className="today-rings" /></div>
    <div className="wrap today-wrap">
      <header className="today-heading">
        <p>{t.city} <span aria-hidden="true">·</span> <time dateTime={localDay}>{date.format(now)}</time></p>
        <h1 id="today-title" tabIndex={-1}>{t.title}</h1>
        <p>{t.intro}</p>
      </header>

      <div className="today-grid">
        <Card name="outfit" title={t.outfit} icon="coat" source={<small>{t.forecast}
          {currentWeather && <> · <time dateTime={currentWeather.time + ':00+05:00'}>{time.format(weather.timestamp)}</time></>}
        </small>}>
          {currentWeather ? <>
            <p className="today-value">{temperature(currentWeather.temperature_2m)}</p>
            {outfit && <p>{common.outfits[outfit]}</p>}
            {outfit && <p className="today-detail">{common.feels} {temperature(currentWeather.apparent_temperature)}</p>}
            {eveningDiff !== null && <p className="today-detail">
              {t.feelsBy} {temperature(evening, signedNumber)} · {eveningDiff === 0 ? t.sameFeels
                : eveningDiff < 0 ? t.coolerBy(tempNumber.format(-eveningDiff))
                : t.warmerBy(tempNumber.format(eveningDiff))}
            </p>}
            {walkChoices.length > 0 && <div className="today-hour-block">
              <label className="today-hour-label" htmlFor="today-walk-hour">{t.hourChoice}</label>
              <select id="today-walk-hour" className="today-hour-select" value={departure ? departureHour : ''}
                aria-describedby="today-walk-note" onChange={event => setDepartureHour(event.target.value)}>
                <option value="" disabled>{t.hourPlaceholder}</option>
                {walkChoices.map(({ ms }) => <option key={ms} value={ms}>{time.format(ms)}</option>)}
              </select>
              {departure && <p id="today-walk-result" className="today-hour-result">
                {departure.temp === null ? t.hourNoData : temperature(departure.temp, signedNumber)}
                {departure.kind && <> · {common.weatherKinds[departure.kind]}</>}
              </p>}
              <p id="today-walk-note" className="today-detail">{t.hourForecastNote}</p>
            </div>}
          </> : <p>{stateText(weather)}</p>}
          {refreshMarker(weather)}
          {weatherRetryVisible && retryButton(t.outfit, retryWeather)}
          {weatherModel && <EnvironmentHourHistory locale={locale} hourly={weatherModel.hourly}
            reference={weather.timestamp} metric="temperature" />}
        </Card>

        <Card name="air" title={t.air} icon="air"
          source={<small>{t.model} · Open-Meteo{currentAir && <> · <time dateTime={currentAir.time + ':00+05:00'}>{time.format(air.timestamp)}</time></>}</small>}
          link={<a href="/air">{t.airLink}<OverviewIcon name="arrow" /></a>}>
          {currentAir ? <>
            <p className="today-value">{number.format(currentAir.pm2_5)} <span>{common.airUnit}</span></p>
            <p className="today-detail">{t.currentPm}</p>
            {aqi ? <div className="today-air-summary">
              <p className="today-air-category" data-category={aqi.category}>{common.airCategories[aqi.category][0]}</p>
              <p className="today-detail">{t.airBasis} · {common.aqi(number.format(aqi.index))}</p>
              <p>{common.daily(number.format(airSummary.average))}</p>
            </div> : <p className="today-detail">{common.dailyEmpty}</p>}
            {airSummary.values.some(Number.isFinite) && <Sparkline values={airSummary.values} caption={common.airChart}
              unit={common.airUnit} format={number.format} t={common} />}
            <p className="today-detail">{t.airNote}</p>
          </> : <p>{stateText(air)}</p>}
          {refreshMarker(air)}
          {airRetryVisible && retryButton(t.air, retryAir)}
          {currentAir && <EnvironmentHourHistory locale={locale} hourly={air.data.hourly}
            reference={air.timestamp} metric="air" />}
        </Card>

        <Card name="rain" title={t.rain} icon="rain" source={forecast}>
          {!weatherModel ? <p>{stateText(weather)}</p> : <>
            {rain && <>
              <p className="today-value">{percent.format(rain.value / 100)}</p>
              <p className="today-detail">{t.rainPeak} · {time.format(rain.end - hourMs)}–{time.format(rain.end)}</p>
              {rain.value !== 50 && <p>{rain.value > 50 ? (rain.kind === 'snow' ? t.snow : t.rainHigh) : t.rainLow}</p>}
            </>}
            {rainNext.length > 0 && <>
              <p className="today-detail">{t.rainNext}</p>
              <ul className="today-rain-list" role="list" aria-label={t.rainNext}>
                {rainNext.map(({ start, end, value }) => <li key={end}>
                  <span>{time.format(start)}–{time.format(end)}</span>
                  <span>{value === null ? t.rainNoData : percent.format(value / 100)}</span>
                </li>)}
              </ul>
            </>}
            {!rain && <p>{t.rainUnavailable}</p>}
            <EnvironmentHourHistory locale={locale} hourly={weatherModel.hourly}
              reference={weather.timestamp} metric="precipitation" />
          </>}
        </Card>

        <Card name="sun" title={t.sun} icon="clear" source={forecast}>
          {!weatherModel ? <p>{stateText(weather)}</p> : <>
            {hasDailyUv && <>
              <p className="today-value">{number.format(uv)}</p>
              <p>{t.uvNote}</p>
            </>}
            {(uvPeak || sunrise || sunset) && <ul className="today-rain-list" role="list">
              {sunrise && <DaylightTime title={t.uvSunrise} localTime={sunrise} format={time.format} />}
              {uvPeak && <li>
                <span>{t.uvPeakHour}</span>
                <span>{time.format(uvPeak.end - hourMs)}–{time.format(uvPeak.end)}</span>
              </li>}
              {sunset && <DaylightTime title={t.uvSunset} localTime={sunset} format={time.format} />}
              {daylightMinutes > 0 && <li><span>{t.daylight}</span><span>{formatDaylight(daylightMinutes, locale)}</span></li>}
            </ul>}
            {!hasDailyUv && !uvPeak && !sunrise && !sunset && <p>{stateText(weather)}</p>}
            <EnvironmentHourHistory locale={locale} hourly={weatherModel.hourly}
              reference={weather.timestamp} metric="uv" />
          </>}
        </Card>
      </div>
    </div>
  </section>;
}
