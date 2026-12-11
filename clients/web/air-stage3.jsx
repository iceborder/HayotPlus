// Air Stage 3 — pollutants grid, hourly chart and 5-day forecast below the hero.
// Data comes from the same Stage 1 Open-Meteo/CAMS feed (no new requests): hourly
// series exist only for PM2.5/PM10/us_aqi, so other pollutants stay neutral instead
// of inventing categories (BR-05). Categories follow the averaging windows of their
// references (EPA 24 h for PM, WHO 2021 for the rest — see air-pollutants.js).
// The ventilation advice is neutral until a server-approved rule exists (F-6.2, BR-12).
import React, { useMemo, useState } from 'react';
import { EnvironmentHourHistory } from './environment-hour-history.jsx';
import { getForecastDays } from './forecast-days.js';
import {
  bandPosition, hourlyPoints, pollutantAssessment,
  WHO_GUIDELINES,
} from './air-pollutants.js';

const POLLUTANT_IDS = ['pm2_5', 'pm10', 'nitrogen_dioxide', 'ozone', 'sulphur_dioxide', 'carbon_monoxide'];
const UNITS = { pm2_5: 'µg/m³', pm10: 'µg/m³', nitrogen_dioxide: 'µg/m³', ozone: 'µg/m³', sulphur_dioxide: 'µg/m³', carbon_monoxide: 'µg/m³' };
export const CATEGORY_COLORS = { good: 'var(--aqi-good)', moderate: 'var(--aqi-moderate)', sensitive: 'var(--aqi-sensitive)', unhealthy: 'var(--aqi-unhealthy)', 'very-unhealthy': 'var(--aqi-very-unhealthy)', hazardous: 'var(--aqi-hazardous)', below: 'var(--aqi-good)', above: 'var(--aqi-sensitive)', neutral: 'var(--muted)' };
export { PM25_BAND_STOPS } from './air-pollutants.js';

export const airStage3Copy = {
  ru: {
    pollutants: {
      title: 'Загрязнители',
      items: {
        pm2_5: { name: 'PM2.5', meaning: 'Мелкие частицы до 2,5 мкм — проникают глубоко в дыхательные пути.' },
        pm10: { name: 'PM10', meaning: 'Частицы до 10 мкм — пыль, пыльца, дым.' },
        nitrogen_dioxide: { name: 'NO₂', meaning: 'Диоксид азота — транспорт и сжигание топлива.' },
        ozone: { name: 'O₃', meaning: 'Приземный озон — образуется в солнечную погоду из выхлопа.' },
        sulphur_dioxide: { name: 'SO₂', meaning: 'Диоксид серы — промышленные выбросы и уголь.' },
        carbon_monoxide: { name: 'CO', meaning: 'Угарный газ — неполное сгорание топлива.' },
      },
      averaging: { mean24: 'среднее за 24 часа', mean8: 'среднее за 8 часов', current: 'текущий час модели', unavailable: 'усреднение недоступно' },
      sourceEpa: 'Категория: пороги US EPA, среднее за 24 часа (µg/m³).',
      sourceWho: guideline => `Ориентир ВОЗ 2021: ${guideline} µg/m³ за своё окно усреднения.`,
      sourceNeutral: 'Часового ряда нет — категория не рассчитывается, показан текущий час модели.',
      below: 'ниже ориентира ВОЗ', above: 'выше ориентира ВОЗ',
      hintLabel: 'Подробнее об этом показателе',
      noData: 'Нет данных',
    },
    categories: { good: 'Хороший', moderate: 'Умеренный', sensitive: 'Вредно для чувствительных групп', unhealthy: 'Вредный', 'very-unhealthy': 'Очень вредный', hazardous: 'Опасный' },
    chart: {
      title: 'Воздух по часам',
      tabPast: 'Прошлые 24 ч', tabForecast: 'Прогноз 48 ч',
      nowLabel: 'Час модели', worstLabel: 'Худший час прогноза',
      pointLabel: (time, value) => `${time} · PM2.5 ${value} µg/m³`,
      pointMissing: time => `${time} · нет данных`,
      tableCaptionPast: 'PM2.5 по часам: модельная история CAMS через Open-Meteo',
      tableCaptionForecast: 'PM2.5 по часам: прогноз CAMS через Open-Meteo',
      tableSummary: 'Показать по часам',
      skipToTable: 'Перейти к таблице по часам',
      columnTime: 'Дата и время · Ташкент', columnValue: 'PM2.5, µg/m³',
      ventilation: 'Проветривание',
      ventilationNeutral: 'Окно проветривания появится после утверждения серверного правила (F-6.2). Сейчас рекомендаций нет.',
      noData: 'Данных по часам нет.',
      hint: 'Точки диаграммы доступны с клавиатуры: Tab перемещает по точкам, значение показывается под графиком.',
      activeLabel: 'Выбранная точка',
      coverage: (have, total) => `Есть данные за ${have} из ${total} часов`,
    },
    forecast: {
      title: 'Прогноз на 5 дней',
      meanLabel: 'Средний PM2.5',
      best: 'Лучший воздух', worst: 'Худший воздух',
      missing: 'Нет полных суток данных',
      historyNote: 'Модель CAMS: история и прогноз различаются, разрывы не заполняются.',
      completeness: (full, total) => `Полные сутки с данными: ${full} из ${total}. Open-Meteo не передаёт время выпуска CAMS и доверительный интервал в этом ответе.`,
      hoursAvailable: hours => `${hours} из 24 часов`,
    },
    loading: 'Загрузка…', failed: 'Не удалось получить данные. Попробуйте ещё раз.', retry: 'Повторить загрузку города',
    scope: 'Ташкент, город · CAMS / Open-Meteo · время Ташкента',
    stale: 'Устаревшая оценка',
    expired: 'Городской выпуск устарел. Обновите данные.',
  },
  'uz-Latn': {
    pollutants: {
      title: 'Zararli moddalar',
      items: {
        pm2_5: { name: 'PM2.5', meaning: '2,5 µm gacha mayda zarrachalar — nafas yo‘llariga chuqur kiradi.' },
        pm10: { name: 'PM10', meaning: '10 µm gacha zarrachalar — chang, chango‘t, tutun.' },
        nitrogen_dioxide: { name: 'NO₂', meaning: 'Azot dioksidi — transport va yoqilg‘i yonishi.' },
        ozone: { name: 'O₃', meaning: 'Yer ustidagi ozon — quyoshli havoda chiqindidan hosil bo‘ladi.' },
        sulphur_dioxide: { name: 'SO₂', meaning: 'Oltingugurt dioksidi — sanoat chiqindilari va ko‘mir.' },
        carbon_monoxide: { name: 'CO', meaning: 'Uglerod oksidi — yoqilg‘ining to‘liq yonmasligi.' },
      },
      averaging: { mean24: '24 soatlik o‘rtacha', mean8: '8 soatlik o‘rtacha', current: 'modelning joriy soati', unavailable: 'o‘rtacha mavjud emas' },
      sourceEpa: 'Toifa: US EPA chegaralari, 24 soatlik o‘rtacha (µg/m³).',
      sourceWho: guideline => `VOZ 2021 ko‘rsatkichi: ${guideline} µg/m³ o‘z oynasida.`,
      sourceNeutral: 'Soatlik qator yo‘q — toifa hisoblanmaydi, modelning joriy soati ko‘rsatiladi.',
      below: 'VOZ ko‘rsatkichidan past', above: 'VOZ ko‘rsatkichidan yuqori',
      hintLabel: 'Bu ko‘rsatkich haqida batafsil',
      noData: 'Ma’lumot yo‘q',
    },
    categories: { good: 'Yaxshi', moderate: 'O‘rtacha', sensitive: 'His qiluvchilar uchun zararli', unhealthy: 'Zararli', 'very-unhealthy': 'Juda zararli', hazardous: 'Xavfli' },
    chart: {
      title: 'Havo soatlar bo‘yicha',
      tabPast: 'O‘tgan 24 soat', tabForecast: 'Prognost 48 soat',
      nowLabel: 'Model soati', worstLabel: 'Prognozning eng yomon soati',
      pointLabel: (time, value) => `${time} · PM2.5 ${value} µg/m³`,
      pointMissing: time => `${time} · ma’lumot yo‘q`,
      tableCaptionPast: 'PM2.5 soatlar bo‘yicha: CAMS model tarixi Open-Meteo orqali',
      tableCaptionForecast: 'PM2.5 soatlar bo‘yicha: CAMS prognozi Open-Meteo orqali',
      tableSummary: 'Soatlar bo‘yicha ko‘rsatish',
      skipToTable: 'Soatlar jadvaliga o‘tish',
      columnTime: 'Sana va vaqt · Toshkent', columnValue: 'PM2.5, µg/m³',
      ventilation: 'Ishitish',
      ventilationNeutral: 'Ishitish oynasi server qoidasi tasdiqlangach paydo bo‘ladi (F-6.2). Hozir tavsiyalar yo‘q.',
      noData: 'Soatlar bo‘yicha ma’lumot yo‘q.',
      hint: 'Diagramma nuqtalari klaviatura bilan ochiladi: Tab — keyingi nuqta, qiymat grafig ostida ko‘rinadi.',
      activeLabel: 'Tanlangan nuqta',
      coverage: (have, total) => `${total} soatdan ${have} tasida ma’lumot bor`,
    },
    forecast: {
      title: '5 kunlik prognost',
      meanLabel: 'O‘rtacha PM2.5',
      best: 'Eng toza havo', worst: 'Eng yomon havo',
      missing: 'To‘liq sutka ma’lumoti yo‘q',
      historyNote: 'CAMS modeli: tarix va prognost ajratiladi, uzilishlar to‘ldirilmaydi.',
      completeness: (full, total) => `${total} kundan ${full} kun uchun to‘liq ma’lumot bor. Bu javobda Open-Meteo CAMS chiqarilgan vaqtini va ishonch oralig‘ini bermaydi.`,
      hoursAvailable: hours => `24 soatdan ${hours} soat`,
    },
    loading: 'Yuklanmoqda…', failed: 'Ma’lumot olinmadi. Qayta urinib ko‘ring.', retry: 'Shahar ma’lumotlarini qayta yuklash',
    scope: 'Toshkent shahri · CAMS / Open-Meteo · Toshkent vaqti',
    stale: 'Eskirgan baho',
    expired: 'Shahar ma’lumotlari eskirgan. Ma’lumotlarni yangilang.',
  },
  'uz-Cyrl': {
    pollutants: {
      title: 'Зарарли моддалар',
      items: {
        pm2_5: { name: 'PM2.5', meaning: '2,5 мкм гача майда заррачалар — нафас йўлларига чуқур киради.' },
        pm10: { name: 'PM10', meaning: '10 мкм гача заррачалар — чанг, чанго‘т, тутун.' },
        nitrogen_dioxide: { name: 'NO₂', meaning: 'Азот диоксиди — транспорт ва ёқилғи ёниши.' },
        ozone: { name: 'O₃', meaning: 'Ер устидаги озон — қуёшли ҳавода чиқиндидан ҳосил бўлади.' },
        sulphur_dioxide: { name: 'SO₂', meaning: 'Олтингугурт диоксиди — саноат чиқиндилари ва кўмир.' },
        carbon_monoxide: { name: 'CO', meaning: 'Углерод оксиди — ёқилғининг тўлиқ ёнмаслиги.' },
      },
      averaging: { mean24: '24 соатлик ўртача', mean8: '8 соатлик ўртача', current: 'модельнинг жорий соати', unavailable: 'ўртача мавжуд эмас' },
      sourceEpa: 'Тоифа: US EPA чегаралари, 24 соатлик ўртача (µg/m³).',
      sourceWho: guideline => `ВОЗ 2021 кўрсаткичи: ${guideline} µg/m³ ўз ойнасида.`,
      sourceNeutral: 'Соатлик қатор йўқ — тоифа ҳисобланмайди, модельнинг жорий соати кўрсатилади.',
      below: 'ВОЗ кўрсаткичидан паст', above: 'ВОЗ кўрсаткичидан юқори',
      hintLabel: 'Бу кўрсаткич ҳақида батафсил',
      noData: 'Маълумот йўқ',
    },
    categories: { good: 'Яхши', moderate: 'Ўртача', sensitive: 'Ҳис қилувчилар учун зарарли', unhealthy: 'Зарарли', 'very-unhealthy': 'Жуда зарарли', hazardous: 'Хавфли' },
    chart: {
      title: 'Ҳаво соатлар бўйича',
      tabPast: 'Ўтган 24 соат', tabForecast: 'Прогноз 48 соат',
      nowLabel: 'Модель соати', worstLabel: 'Прогнознинг энг ёмон соати',
      pointLabel: (time, value) => `${time} · PM2.5 ${value} µg/m³`,
      pointMissing: time => `${time} · маълумот йўқ`,
      tableCaptionPast: 'PM2.5 соатлар бўйича: CAMS модели тарихи Open-Meteo орқали',
      tableCaptionForecast: 'PM2.5 соатлар бўйича: CAMS прогнози Open-Meteo орқали',
      tableSummary: 'Соатлар бўйича кўрсатиш',
      skipToTable: 'Соатлар жадвалига ўтиш',
      columnTime: 'Сана ва вақт · Тошкент', columnValue: 'PM2.5, µg/m³',
      ventilation: 'Ишитиш',
      ventilationNeutral: 'Ишитиш ойнаси сервер қоидаси тасдиқлангач пайдо бўлади (F-6.2). Ҳозир тавсиялар йўқ.',
      noData: 'Соатлар бўйича маълумот йўқ.',
      hint: 'Диаграмма нуқталари клавиатура билан очилади: Tab — кейинги нуқта, қиймат графики остида кўринади.',
      activeLabel: 'Танланган нуқта',
      coverage: (have, total) => `${total} соатдан ${have} тасида маълумот бор`,
    },
    forecast: {
      title: '5 кунлик прогноз',
      meanLabel: 'Ўртача PM2.5',
      best: 'Энг тоза ҳаво', worst: 'Энг ёмон ҳаво',
      missing: 'Тўлиқ сутка маълумоти йўқ',
      historyNote: 'CAMS модели: тарих ва прогноз ажратилади, узилишлар тўлдирилмайди.',
      completeness: (full, total) => `${total} кундан ${full} кун учун тўлиқ маълумот бор. Бу жавобда Open-Meteo CAMS чиқарилган вақтини ва ишонч оралиғини бермайди.`,
      hoursAvailable: hours => `24 соатдан ${hours} соат`,
    },
    loading: 'Юкланмоқда…', failed: 'Маълумот олинмади. Қайта уриниб кўринг.', retry: 'Шаҳар маълумотларини қайта юклаш',
    scope: 'Тошкент шаҳри · CAMS / Open-Meteo · Тошкент вақти',
    stale: 'Эскирган баҳо',
    expired: 'Шаҳар маълумотлари эскирган. Маълумотларни янгиланг.',
  },
  en: {
    pollutants: {
      title: 'Pollutants',
      items: {
        pm2_5: { name: 'PM2.5', meaning: 'Fine particles up to 2.5 µm — penetrate deep into the airways.' },
        pm10: { name: 'PM10', meaning: 'Particles up to 10 µm — dust, pollen, smoke.' },
        nitrogen_dioxide: { name: 'NO₂', meaning: 'Nitrogen dioxide — traffic and fuel combustion.' },
        ozone: { name: 'O₃', meaning: 'Ground-level ozone — forms in sunny weather from exhaust.' },
        sulphur_dioxide: { name: 'SO₂', meaning: 'Sulphur dioxide — industrial emissions and coal.' },
        carbon_monoxide: { name: 'CO', meaning: 'Carbon monoxide — incomplete fuel combustion.' },
      },
      averaging: { mean24: '24-hour mean', mean8: '8-hour mean', current: 'current model hour', unavailable: 'averaging unavailable' },
      sourceEpa: 'Category: US EPA breakpoints, 24-hour mean (µg/m³).',
      sourceWho: guideline => `WHO 2021 guideline: ${guideline} µg/m³ over its own window.`,
      sourceNeutral: 'No hourly series — the category is not computed; the current model hour is shown.',
      below: 'below the WHO guideline', above: 'above the WHO guideline',
      hintLabel: 'More about this pollutant',
      noData: 'No data',
    },
    categories: { good: 'Good', moderate: 'Moderate', sensitive: 'Unhealthy for sensitive groups', unhealthy: 'Unhealthy', 'very-unhealthy': 'Very unhealthy', hazardous: 'Hazardous' },
    chart: {
      title: 'Air by hour',
      tabPast: 'Past 24 h', tabForecast: '48 h forecast',
      nowLabel: 'Model time', worstLabel: 'Worst forecast hour',
      pointLabel: (time, value) => `${time} · PM2.5 ${value} µg/m³`,
      pointMissing: time => `${time} · no data`,
      tableCaptionPast: 'PM2.5 by hour: CAMS model history via Open-Meteo',
      tableCaptionForecast: 'PM2.5 by hour: CAMS forecast via Open-Meteo',
      tableSummary: 'Show hourly values',
      skipToTable: 'Skip to the hourly table',
      columnTime: 'Date and time · Tashkent', columnValue: 'PM2.5, µg/m³',
      ventilation: 'Ventilation',
      ventilationNeutral: 'The ventilation window appears once the server rule is approved (F-6.2). No recommendations yet.',
      noData: 'No hourly data.',
      hint: 'Chart points are keyboard accessible: Tab moves between points, the value is shown under the chart.',
      activeLabel: 'Selected point',
      coverage: (have, total) => `Data available for ${have} of ${total} hours`,
    },
    forecast: {
      title: '5-day forecast',
      meanLabel: 'Mean PM2.5',
      best: 'Best air', worst: 'Worst air',
      missing: 'No full-day data',
      historyNote: 'CAMS model: history and forecast are separate, gaps are never filled.',
      completeness: (full, total) => `Complete data for ${full} of ${total} days. This Open-Meteo response omits CAMS issuance time and the confidence interval.`,
      hoursAvailable: hours => `${hours} of 24 hours`,
    },
    loading: 'Loading…', failed: 'Could not load the data. Please try again.', retry: 'Retry city data',
    scope: 'Tashkent city · CAMS / Open-Meteo · Tashkent time',
    stale: 'Stale estimate',
    expired: 'The city model is out of date. Refresh the data.',
  },
};

function stage3Format(locale) {
  return {
    time: new Intl.DateTimeFormat(locale, { timeStyle: 'short', timeZone: 'Asia/Tashkent' }).format,
    weekday: new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'Asia/Tashkent' }).format,
    date: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'Asia/Tashkent' }).format,
    number: new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format,
    dateTime: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Tashkent' }).format,
  };
}

export function ScaleStrip({ band, value }) {
  // Each pollutant draws its own reference scale; a neutral scale has no marker
  // and never implies a category.
  if (band.kind === 'neutral') {
    return <div className="air-pollutant-scale" aria-hidden="true"><span className="air-pollutant-scale-neutral" style={{ inlineSize: '100%' }} /></div>;
  }
  const colors = band.kind === 'who'
    ? ['good', 'sensitive']
    : ['good', 'moderate', 'sensitive', 'unhealthy', 'very-unhealthy', 'hazardous'];
  const stops = band.stops;
  const widths = stops.slice(1).map((stop, index) => stop - stops[index]);
  const position = bandPosition(stops, value);
  return (
    <div className="air-pollutant-scale" aria-hidden="true">
      {widths.map((width, index) => (
        <span key={colors[index]} style={{ inlineSize: `${width / stops.at(-1) * 100}%`, background: CATEGORY_COLORS[colors[index]] }} />
      ))}
      {position !== null && <span className="air-band-marker" style={{ insetInlineStart: `${position}%` }} />}
    </div>
  );
}

function PollutantTile({ id, t, locale, assessment }) {
  const guideline = WHO_GUIDELINES[id];
  const meaning = t.pollutants.items[id];
  const dotColor = assessment.category ? CATEGORY_COLORS[assessment.category] : CATEGORY_COLORS.neutral;
  const categoryText = ['below', 'above'].includes(assessment.category) ? t.pollutants[assessment.category]
    : assessment.category ? t.categories[assessment.category] : t.pollutants.noData;
  const source = id === 'pm2_5' || id === 'pm10' ? t.pollutants.sourceEpa
    : assessment.mean !== null ? t.pollutants.sourceWho(guideline) : t.pollutants.sourceNeutral;
  return (
    <li className="air-pollutant" data-neutral={assessment.value === null ? 'true' : undefined}>
      <div className="air-pollutant-head">
        <strong>{meaning.name}</strong>
        <details className="air-hint">
          <summary aria-label={t.pollutants.hintLabel}>?</summary>
          <p>{meaning.meaning} {source}</p>
        </details>
      </div>
      <p className="air-pollutant-meaning">{meaning.meaning}</p>
      <p className="air-pollutant-value">
        {assessment.value === null ? t.pollutants.noData : new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(assessment.value)}
        {' '}<small>{UNITS[id]}</small>
      </p>
      <p className="air-pollutant-meta">
        <span className="air-pollutant-dot" style={{ background: dotColor }} aria-hidden="true" />
        {categoryText} · {t.pollutants.averaging[assessment.averaging]}
      </p>
      <ScaleStrip band={assessment.band} value={assessment.value} />
      <p className="air-pollutant-source">{source}</p>
    </li>
  );
}

function CitySectionHeading({ id, title, metadata }) {
  return (
    <header className="air-stage3-header">
      <h2 id={id}>{title}</h2>
      <p className="air-reference">{metadata}</p>
    </header>
  );
}

function PollutantGrid({ t, locale, data, currentTime, metadata }) {
  const assessments = POLLUTANT_IDS.map(id => pollutantAssessment(id, data.hourly, currentTime, data.current?.[id]));
  return (
    <section className="air-stage3" aria-labelledby="air-pollutants-title">
      <CitySectionHeading id="air-pollutants-title" title={t.pollutants.title} metadata={metadata} />
      <ul className="air-pollutants">
        {POLLUTANT_IDS.map((id, index) => <PollutantTile key={id} id={id} t={t} locale={locale} assessment={assessments[index]} />)}
      </ul>
    </section>
  );
}

function HourlyChart({ t, locale, hourly, currentTime, tab, activeTime, onSelectTime }) {
  const format = stage3Format(locale);
  const direction = tab === 'past' ? 'past' : 'future';
  const points = hourlyPoints(hourly, currentTime, tab === 'past' ? 24 : 48, direction) ?? [];
  const finite = points.filter(point => point.value !== null);
  const max = Math.max(50, ...finite.map(point => point.value));
  const width = 640;
  const height = 200;
  const pad = { top: 14, right: 8, bottom: 18, left: 8 };
  // Reserve the first forecast slot for the model time, before the first future hour.
  const offset = tab === 'future' ? 1 : 0;
  const x = index => pad.left + (index + offset) * (width - pad.left - pad.right) / Math.max(1, points.length - 1 + offset);
  const y = value => pad.top + (1 - value / max) * (height - pad.top - pad.bottom);
  const segments = [];
  let run = [];
  points.forEach((point, index) => {
    if (point.value === null) { if (run.length) segments.push(run); run = []; }
    else run.push({ ...point, x: x(index), y: y(point.value) });
  });
  if (run.length) segments.push(run);
  const worst = direction === 'future' && finite.length
    ? segments.flat().reduce((highest, point) => point.value > highest.value ? point : highest)
    : null;
  const active = points.find(point => point.time === activeTime);
  const nowX = tab === 'past' ? x(points.length - 1) : pad.left;
  return (
    <div className="air-chart">
      <a className="air-skip-table" href="#air-hours-table"
        onClick={event => {
          event.preventDefault();
          document.getElementById('air-hours-table')?.querySelector('summary')?.focus();
        }}>{t.chart.skipToTable}</a>
      <svg className="air-chart-svg" viewBox={`0 0 ${width} ${height}`} role="img"
        aria-label={tab === 'past' ? t.chart.tabPast : t.chart.tabForecast}>
        <rect x={pad.left} y={pad.top} width={width - pad.left - pad.right}
          height={height - pad.top - pad.bottom} fill="var(--shade)" aria-hidden="true" />
        <line x1={nowX} x2={nowX} y1={pad.top} y2={height - pad.bottom}
          stroke="var(--text)" strokeWidth="2" strokeDasharray="4 3" aria-hidden="true" />
        {segments.map((segment, index) => (
          <polyline key={index} fill="none" stroke="var(--text)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round"
            points={segment.map(point => `${point.x},${point.y}`).join(' ')} />
        ))}
        {worst && <circle className="air-chart-peak" cx={worst.x} cy={worst.y} r="8"
          fill="none" stroke="var(--gold)" strokeWidth="2" aria-hidden="true" />}
        {points.map((point, index) => (
          <g key={point.time} tabIndex="0" role="img" className="air-chart-point"
            aria-label={point.value === null ? t.chart.pointMissing(format.time(point.time)) : t.chart.pointLabel(format.time(point.time), format.number(point.value))}
            onFocus={() => onSelectTime(point.time)} onPointerDown={() => onSelectTime(point.time)}>
            <circle cx={x(index)} cy={point.value === null ? height - pad.bottom : y(point.value)}
              r={point.value === null ? 2.5 : 4}
              fill={point.value === null ? 'none' : 'var(--gold)'}
              stroke={point.value === null ? 'var(--muted)' : 'var(--text)'} strokeWidth="1.5" />
          </g>
        ))}
      </svg>
      <div className="air-chart-key">
        <p className="air-reference">{t.chart.nowLabel} · {format.dateTime(currentTime)}</p>
        {worst && <p><strong>{t.chart.worstLabel}</strong> · {t.chart.pointLabel(format.dateTime(worst.time), format.number(worst.value))}</p>}
      </div>
      <p className="air-chart-active" role="status">
        {active ? (active.value === null ? t.chart.pointMissing(format.dateTime(active.time))
          : t.chart.pointLabel(format.dateTime(active.time), format.number(active.value))) : t.chart.hint}
      </p>
      {points.length > 0 && <p className="air-chart-coverage">{t.chart.coverage(finite.length, points.length)}</p>}
      <details className="air-hours-table" id="air-hours-table">
        <summary>{t.chart.tableSummary}</summary>
        <table>
          <caption>{tab === 'past' ? t.chart.tableCaptionPast : t.chart.tableCaptionForecast}</caption>
          <thead><tr><th scope="col">{t.chart.columnTime}</th><th scope="col">{t.chart.columnValue}</th></tr></thead>
          <tbody>
            {points.map(point => (
              <tr key={point.time}>
                <th scope="row">
                  <time dateTime={new Date(point.time).toISOString()}>{format.dateTime(point.time)}</time>
                </th>
                <td>{point.value === null ? t.pollutants.noData : format.number(point.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      {tab === 'past' && <EnvironmentHourHistory locale={locale} hourly={hourly} reference={currentTime} metric="air" />}
      <p className="air-reference air-ventilation"><strong>{t.chart.ventilation}.</strong> {t.chart.ventilationNeutral}</p>
    </div>
  );
}

function HourlySection({ t, locale, hourly, currentTime, metadata }) {
  const [tab, setTab] = useState('past');
  const [activeTime, setActiveTime] = useState(null);
  const changeTab = nextTab => {
    if (nextTab === tab) return;
    setTab(nextTab);
    setActiveTime(null);
  };
  return (
    <section className="air-stage3" aria-labelledby="air-hours-title">
      <CitySectionHeading id="air-hours-title" title={t.chart.title} metadata={metadata} />
      <div className="air-tabs" role="group" aria-label={t.chart.title}>
        <button type="button" className="air-tab" aria-pressed={tab === 'past'} onClick={() => changeTab('past')}>{t.chart.tabPast}</button>
        <button type="button" className="air-tab" aria-pressed={tab === 'future'} onClick={() => changeTab('future')}>{t.chart.tabForecast}</button>
      </div>
      <HourlyChart t={t} locale={locale} hourly={hourly} currentTime={currentTime} tab={tab}
        activeTime={activeTime} onSelectTime={setActiveTime} />
    </section>
  );
}

function Forecast5({ t, locale, hourly, currentTime, metadata }) {
  const format = stage3Format(locale);
  const days = useMemo(() => getForecastDays(currentTime, null, hourly).slice(0, 5), [hourly, currentTime]);
  const withAir = days.filter(day => day.air);
  const best = withAir.length ? withAir.reduce((min, day) => day.air.pm25 < min.air.pm25 ? day : min).date : null;
  const worst = withAir.length ? withAir.reduce((max, day) => day.air.pm25 > max.air.pm25 ? day : max).date : null;
  return (
    <section className="air-stage3" aria-labelledby="air-forecast-title">
      <CitySectionHeading id="air-forecast-title" title={t.forecast.title} metadata={metadata} />
      <p className="air-reference">{t.forecast.historyNote}</p>
      <p className="air-reference">{t.forecast.completeness(withAir.length, days.length)}</p>
      <ul className="air-forecast">
        {days.map(day => (
          <li key={day.date} className="air-forecast-tile" data-today={day.today ? 'true' : undefined}>
            <time dateTime={day.date}>{format.weekday(day.start)}</time>
            <span className="air-forecast-date">{format.date(day.start)}</span>
            {day.air ? (
              <>
                <span className="air-forecast-value">{format.number(day.air.pm25)} <small>µg/m³</small></span>
                <span className="air-forecast-cat">
                  <span className="air-pollutant-dot" style={{ background: CATEGORY_COLORS[day.air.category] }} aria-hidden="true" />
                  {t.categories[day.air.category]}
                </span>
              </>
            ) : <span className="air-forecast-missing">{t.forecast.missing} · {t.forecast.hoursAvailable(day.airHours)}</span>}
            {best !== worst && day.date === best && <span className="forecast-badge" data-badge="best">{t.forecast.best}</span>}
            {best !== worst && day.date === worst && <span className="forecast-badge" data-badge="worst">{t.forecast.worst}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function AirStage3({ locale, active, data, currentTime, status, freshness, onRetry }) {
  const t = airStage3Copy[locale] ?? airStage3Copy.ru;
  if (!active) return null;
  const metadata = <>{t.scope}{Number.isFinite(currentTime) && <> · <time dateTime={new Date(currentTime).toISOString()}>
    {stage3Format(locale).dateTime(currentTime)}</time></>}{freshness === 'stale' && <> · <strong>{t.stale}</strong></>}</>;
  if (!data || freshness === 'expired' || freshness === 'unknown') {
    const message = status === 'loading' ? t.loading : status === 'error' ? t.failed
      : freshness === 'expired' ? t.expired : t.chart.noData;
    return (
      <section className="air-stage3" aria-labelledby="air-city-data-title">
        <CitySectionHeading id="air-city-data-title" title={t.chart.title} metadata={metadata} />
        <p className="air-reference air-stage3-status" role="status">{message}</p>
        {onRetry && status !== 'loading' && <button type="button" className="button secondary air-stage3-retry" onClick={onRetry}>{t.retry}</button>}
      </section>
    );
  }
  return (
    <>
      <PollutantGrid t={t} locale={locale} data={data} currentTime={currentTime} metadata={metadata} />
      <HourlySection t={t} locale={locale} hourly={data.hourly} currentTime={currentTime} metadata={metadata} />
      <Forecast5 t={t} locale={locale} hourly={data.hourly} currentTime={currentTime} metadata={metadata} />
    </>
  );
}
