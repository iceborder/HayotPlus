import React, { useEffect, useState } from 'react';
import { kpInterval, kpUrl, loadKpIntervals, stormThreshold } from './geomagnetic-data.js';
import './environment-history.css';

const copy = {
  ru: {
    title: 'Магнитные бури', intro: 'Индекс Kp показывает, насколько возмущено магнитное поле Земли.',
    latest: 'Последний завершённый интервал', history: 'Недавние интервалы', estimate: 'Предварительная оценка · время Ташкента',
    storm: 'Достигнут порог магнитной бури', quiet: 'Ниже порога магнитной бури',
    scale: 'Шкала Kp — от 0 до 9. По шкале NOAA магнитная буря начинается с Kp 5. Индекс планетарный.',
    loading: 'Загружаем данные NOAA…', failed: 'Данные NOAA сейчас недоступны.', empty: 'Нет данных за завершённые интервалы.',
    delayed: 'Более свежий интервал пока недоступен.', refresh: 'Обновить', source: 'Источник NOAA SWPC', scales: 'Шкала NOAA',
  },
  'uz-Latn': {
    title: 'Magnit bo‘ronlari', intro: 'Kp indeksi Yer magnit maydonidagi o‘zgarish darajasini ko‘rsatadi.',
    latest: 'Oxirgi yakunlangan davr', history: 'So‘nggi davrlar', estimate: 'Dastlabki baho · Toshkent vaqti',
    storm: 'Magnit bo‘ron chegarasiga yetdi', quiet: 'Magnit bo‘ron chegarasidan past',
    scale: 'Kp shkalasi 0 dan 9 gacha. NOAA shkalasida magnit bo‘ron Kp 5 dan boshlanadi. Indeks butun Yerga taalluqli.',
    loading: 'NOAA ma’lumotlari yuklanmoqda…', failed: 'NOAA ma’lumotlari hozir mavjud emas.', empty: 'Yakunlangan davrlar uchun ma’lumot yo‘q.',
    delayed: 'Yangiroq davr ma’lumotlari hali yo‘q.', refresh: 'Yangilash', source: 'NOAA SWPC manbasi', scales: 'NOAA shkalasi',
  },
  'uz-Cyrl': {
    title: 'Магнит бўронлари', intro: 'Kp индекси Ер магнит майдонидаги ўзгариш даражасини кўрсатади.',
    latest: 'Охирги якунланган давр', history: 'Сўнгги даврлар', estimate: 'Дастлабки баҳо · Тошкент вақти',
    storm: 'Магнит бўрон чегарасига етди', quiet: 'Магнит бўрон чегарасидан паст',
    scale: 'Kp шкаласи 0 дан 9 гача. NOAA шкаласида магнит бўрон Kp 5 дан бошланади. Индекс бутун Ерга тааллуқли.',
    loading: 'NOAA маълумотлари юкланмоқда…', failed: 'NOAA маълумотлари ҳозир мавжуд эмас.', empty: 'Якунланган даврлар учун маълумот йўқ.',
    delayed: 'Янгироқ давр маълумотлари ҳали йўқ.', refresh: 'Янгилаш', source: 'NOAA SWPC манбаси', scales: 'NOAA шкаласи',
  },
  en: {
    title: 'Geomagnetic storms', intro: 'The Kp index describes disturbances in Earth’s magnetic field.',
    latest: 'Latest completed interval', history: 'Recent intervals', estimate: 'Preliminary estimate · Tashkent time',
    storm: 'Geomagnetic storm threshold reached', quiet: 'Below the geomagnetic storm threshold',
    scale: 'Kp ranges from 0 to 9. On the NOAA scale, geomagnetic storms start at Kp 5. Kp is a global index.',
    loading: 'Loading NOAA data…', failed: 'NOAA data is currently unavailable.', empty: 'No data for completed intervals.',
    delayed: 'A more recent interval is unavailable.', refresh: 'Refresh', source: 'NOAA SWPC data source', scales: 'NOAA scale',
  },
};

export function Geomagnetic({ locale }) {
  const t = copy[locale] ?? copy.ru;
  const [state, setState] = useState({ intervals: [], status: 'loading' });
  const [request, setRequest] = useState(0);
  const dates = new Intl.DateTimeFormat(locale, { timeZone: 'Asia/Tashkent', dateStyle: 'medium', timeStyle: 'short' });
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });

  useEffect(() => {
    const controller = new AbortController();
    loadKpIntervals(controller.signal).then(intervals => {
      if (!controller.signal.aborted) setState({ intervals, status: 'ready' });
    }).catch(() => {
      if (!controller.signal.aborted) setState({ intervals: [], status: 'error' });
    });
    return () => controller.abort();
  }, [request]);

  const [latest, ...history] = state.intervals;
  const value = interval => `Kp ${number.format(interval.kp)}`;
  const range = interval => dates.formatRange(interval.start, interval.end);
  const meaning = interval => interval.kp >= stormThreshold ? t.storm : t.quiet;
  const message = { loading: t.loading, error: t.failed, ready: latest ? '' : t.empty }[state.status];

  return <section className="wrap content geomagnetic" aria-labelledby="geomagnetic-title">
    <header>
      <h1 id="geomagnetic-title" tabIndex={-1}>{t.title}</h1>
      <p>{t.intro}</p>
    </header>
    <section className="panel geomagnetic-reading" aria-labelledby="geomagnetic-reading-title">
      <h2 id="geomagnetic-reading-title">{t.latest}</h2>
      <p>{t.estimate}</p>
      {latest && <>
        <p className="geomagnetic-value">{value(latest)}</p>
        <p><time dateTime={new Date(latest.start).toISOString()}>{range(latest)}</time> · {meaning(latest)}</p>
        {Date.now() - latest.end >= kpInterval && <p>{t.delayed}</p>}
      </>}
      {message && <p role="status">{message}</p>}
      <button type="button" className="button secondary" aria-disabled={state.status === 'loading'} onClick={() => {
        if (state.status === 'loading') return;
        setState({ intervals: [], status: 'loading' });
        setRequest(previous => previous + 1);
      }}>{t.refresh}</button>
    </section>
    <p>{t.scale}</p>
    <p className="geomagnetic-sources">
      <a className="text-link" href={kpUrl}>{t.source}</a>
      <a className="text-link" href="https://www.spaceweather.gov/noaa-scales-explanation">{t.scales}</a>
    </p>
    {history.length > 0 && <section aria-labelledby="geomagnetic-history-title">
      <h2 id="geomagnetic-history-title">{t.history}</h2>
      <ul className="geomagnetic-history" role="list">
        {history.slice(0, 8).map(interval => <li className="panel" key={interval.start}>
          <time dateTime={new Date(interval.start).toISOString()}>{range(interval)}</time>
          <strong>{value(interval)}</strong>
          <span>{meaning(interval)}</span>
        </li>)}
      </ul>
    </section>}
  </section>;
}
