// District comparison and shared district-model results for the air page.
// Districts come from one batched CAMS request (air-districts.js) mapped by the
// documented coordinate order; only districts with 24 completed hours (D-42) get a
// number and category, the rest move to the gaps list. Selecting a row syncs the
// shared district state (hero + localStorage); the hero then shows that district's
// center model or an explicit unavailable state — never city-wide values.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { districtLabelColumn, districts } from './districts.js';
import { loadAirDistricts, airDistrictsCacheMs } from './air-districts.js';
import { getFreshness } from './air-stage1.js';
import { ScaleStrip, airStage3Copy, CATEGORY_COLORS, PM25_BAND_STOPS } from './air-stage3.jsx';

const airStage4Copy = {
  ru: {
    districts: {
      title: 'Воздух в районах Ташкента',
      geoNote: 'Оценки CAMS для примерных центров районов.',
      rankNote: 'Средний PM2.5 за 24 полных часа по возрастанию. Одинаковые значения равны; модель не позволяет различить районы с одинаковой оценкой.',
      centerModel: 'модель в центре района',
      source: 'Open-Meteo · CAMS',
      meanLabel: 'среднее за 24 часа',
      selectRow: 'Показать этот район на карточке выше',
      selectedRow: 'Показан выше',
      gaps: 'Нет полных 24 часов (пропуски модели):',
      unavailable: 'Данные районов недоступны.',
      loading: 'Загрузка районов…',
      failed: 'Не удалось получить данные районов. Попробуйте ещё раз.',
      stale: 'Устаревшая оценка',
      expired: 'Устаревшие данные исключены из рейтинга:',
      retry: 'Повторить загрузку районов',
      refresh: 'Обновить районы',
    },
  },
  'uz-Latn': {
    districts: {
      title: 'Toshkent tumanlaridagi havo',
      geoNote: 'CAMS baholari tumanlarning taxminiy markazlari uchun.',
      rankNote: '24 to‘liq soatlik o‘rtacha PM2.5 o‘sish tartibida. Bir xil qiymatlar teng; model bunday tumanlarni farqlamaydi.',
      centerModel: 'tuman markazidagi model',
      source: 'Open-Meteo · CAMS',
      meanLabel: '24 soatlik o‘rtacha',
      selectRow: 'Bu tumanni yuqoridagi kartada ko‘rsatish',
      selectedRow: 'Yuqorida ko‘rsatilgan',
      gaps: 'To‘liq 24 soat yo‘q (model uzilishlari):',
      unavailable: 'Tuman ma’lumotlari mavjud emas.',
      loading: 'Tumanlar yuklanmoqda…',
      failed: 'Tuman ma’lumotlari olinmadi. Qayta urinib ko‘ring.',
      stale: 'Eskirgan baho',
      expired: 'Eskirgan ma’lumotlar reytingdan chiqarildi:',
      retry: 'Tuman ma’lumotlarini qayta yuklash',
      refresh: 'Tumanlarni yangilash',
    },
  },
  'uz-Cyrl': {
    districts: {
      title: 'Тошкент туманларидаги ҳаво',
      geoNote: 'CAMS баҳолари туманларнинг тақминий марказлари учун.',
      rankNote: '24 тўлиқ соатлик ўртача PM2.5 ўсиш тартибида. Бир хил қийматлар тенг; модель бундай туманларни фарқламайди.',
      centerModel: 'туман марказидаги модель',
      source: 'Open-Meteo · CAMS',
      meanLabel: '24 соатлик ўртача',
      selectRow: 'Бу туманни юқоридаги карточда кўрсатиш',
      selectedRow: 'Юқорида кўрсатилган',
      gaps: 'Тўлиқ 24 соат йўқ (модель узилишлари):',
      unavailable: 'Туман маълумотлари мавжуд эмас.',
      loading: 'Туманлар юкланмоқда…',
      failed: 'Туман маълумотлари олинмади. Қайта уриниб кўринг.',
      stale: 'Эскирган баҳо',
      expired: 'Эскирган маълумотлар рейтингдан чиқарилди:',
      retry: 'Туман маълумотларини қайта юклаш',
      refresh: 'Туманларни янгилаш',
    },
  },
  en: {
    districts: {
      title: 'Air across Tashkent districts',
      geoNote: 'CAMS estimates for approximate district centers.',
      rankNote: 'Mean PM2.5 over 24 completed hours, in ascending order. Equal values are tied; the model cannot distinguish districts with the same estimate.',
      centerModel: 'model at the district center',
      source: 'Open-Meteo · CAMS',
      meanLabel: '24-hour mean',
      selectRow: 'Show this district on the card above',
      selectedRow: 'Shown above',
      gaps: 'No full 24 hours (model gaps):',
      unavailable: 'District data is unavailable.',
      loading: 'Loading districts…',
      failed: 'Could not load the district data. Please try again.',
      stale: 'Stale estimate',
      expired: 'Expired data excluded from the ranking:',
      retry: 'Retry district data',
      refresh: 'Refresh districts',
    },
  },
};

function stage4Format(locale) {
  return {
    time: new Intl.DateTimeFormat(locale, { timeStyle: 'short', timeZone: 'Asia/Tashkent' }).format,
    date: new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeZone: 'Asia/Tashkent' }).format,
    number: new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format,
  };
}

export function AirStage4({ locale, district, onDistrict, result, status, now, onRetry }) {
  const base = airStage4Copy[locale] ?? airStage4Copy.ru;
  const t = { ...base, categories: (airStage3Copy[locale] ?? airStage3Copy.ru).categories };
  const format = stage4Format(locale);
  const estimates = (result?.districts ?? []).map(row => ({
    ...row, freshness: getFreshness(row.time, now).state,
  }));
  const expired = estimates.filter(row => row.freshness === 'expired');
  const rows = estimates.filter(row => row.ok && row.freshness !== 'expired' && row.freshness !== 'unknown')
    .sort((a, b) => a.mean24 - b.mean24);
  const gaps = estimates.filter(row => !row.ok && row.freshness !== 'expired');
  const nameOf = id => districts.find(row => row[0] === id)?.[districtLabelColumn(locale)] ?? id;
  return (
    <section className="air-stage4" aria-labelledby="air-districts-title">
      <div className="air-district-heading">
        <h2 id="air-districts-title" tabIndex={-1}>{t.districts.title}</h2>
        <p className="air-reference">{t.districts.geoNote}</p>
        <p className="air-reference">{t.districts.rankNote}</p>
        <button type="button" className="button secondary air-district-refresh" onClick={onRetry}
          aria-disabled={status === 'loading'}>
          {status === 'error' ? t.districts.retry : t.districts.refresh}
        </button>
        {status === 'loading' && <p className="air-reference" role="status">{t.districts.loading}</p>}
        {status === 'error' && <p className="air-reference" role="alert">{t.districts.failed}</p>}
      </div>
      {status === 'ready' && rows.length === 0 && gaps.length > 0 && (
        <p className="air-reference" role="status">{t.districts.unavailable}</p>
      )}
      {rows.length > 0 && (
        <ul className="air-districts">
          {rows.map(row => {
            const name = nameOf(row.id);
            const selected = district === row.id;
            return (
              <li key={row.id}>
                <button type="button" className="air-district-row" aria-pressed={selected}
                  onClick={() => onDistrict(selected ? '' : row.id)}>
                  <span className="air-district-name">{name}</span>
                  <span className="air-district-value">{format.number(row.mean24)} <small>µg/m³</small></span>
                  <span className="air-district-bar"><ScaleStrip band={{ kind: 'epa', stops: PM25_BAND_STOPS }} value={row.mean24} /></span>
                  <span className="air-district-cat">
                    <span className="air-pollutant-dot" style={{ background: CATEGORY_COLORS[row.category] }} aria-hidden="true" />
                    {t.categories[row.category]}
                  </span>
                  <span className="air-district-meta">
                    {t.districts.centerModel} · {t.districts.meanLabel} · {t.districts.source}
                    {row.time !== null && <> · <time dateTime={new Date(row.time).toISOString()}>{format.date(row.time)} {format.time(row.time)}</time></>}
                    {row.freshness === 'stale' && <> · <strong>{t.districts.stale}</strong></>}
                  </span>
                  <span className="air-district-state">{selected ? t.districts.selectedRow : t.districts.selectRow}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {gaps.length > 0 && (
        <p className="air-district-gaps">
          {t.districts.gaps}{' '}
          {gaps.map(row => nameOf(row.id)).join(' · ')}
        </p>
      )}
      {expired.length > 0 && (
        <p className="air-district-gaps" role="status">
          {t.districts.expired}{' '}{expired.map(row => nameOf(row.id)).join(' · ')}
        </p>
      )}
    </section>
  );
}

export function useAirDistricts(active) {
  const [result, setResult] = useState(null);
  const [status, setStatus] = useState('idle'); // idle | loading | ready | error
  const request = useRef(0);

  const load = useCallback(async (bypass = false) => {
    const id = ++request.current;
    setStatus('loading');
    try {
      const next = await loadAirDistricts({ bypass });
      if (id !== request.current) return;
      setResult(next);
      setStatus('ready');
    } catch {
      if (id !== request.current) return;
      setResult(null);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    if (!active) return undefined;
    load(false);
    const auto = setInterval(() => load(false), airDistrictsCacheMs);
    return () => { request.current += 1; clearInterval(auto); };
  }, [active, load]);

  const refresh = () => {
    if (status !== 'loading') load(true);
  };
  return { result, status, refresh };
}
