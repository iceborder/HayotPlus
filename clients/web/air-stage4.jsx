// Air Stage 4 — «Районы Ташкента» and «Что делать сейчас» below Stage 3.
// Districts come from one batched CAMS request (air-districts.js) mapped by the
// documented coordinate order; only districts with 24 completed hours (D-42) get a
// number and category, the rest move to the gaps list. Selecting a row syncs the
// shared district state (hero + localStorage); the hero then shows that district's
// center model or an explicit unavailable state — never city-wide values.
// Advice is rendered only from a published approved RuleVersion; without one the
// section stays in a localized neutral state and never invents items, diagnoses,
// ventilation windows or masks (BR-12, AI-G, F-6.2). Disclaimer follows AC-07
// (“taxminiy” advice) — no clinical claim.
import React, { useEffect, useRef, useState } from 'react';
import { ProfileChips } from './air-hero.jsx';
import { districtLabelColumn, districts } from './districts.js';
import { loadAirDistricts, airDistrictsCacheMs } from './air-districts.js';
import { ScaleStrip, airStage3Copy, CATEGORY_COLORS, PM25_BAND_STOPS } from './air-stage3.jsx';

const airStage4Copy = {
  ru: {
    districts: {
      title: 'Районы Ташкента',
      geoNote: 'Оценка модели CAMS в центре района (координаты approximate, please verify) — это не станционное измерение и не общегородская оценка (D-45).',
      rankNote: 'Рейтинг по возрастанию среднего PM2.5 за 24 полных часа.',
      centerModel: 'модель в центре района',
      source: 'Open-Meteo · CAMS',
      meanLabel: 'среднее за 24 часа',
      selectRow: 'Показать этот район на карточке выше',
      selectedRow: 'Показан выше',
      gaps: 'Нет полных 24 часов (пропуски модели):',
      unavailable: 'Данные районов недоступны.',
      loading: 'Загрузка районов…',
      failed: 'Не удалось получить данные районов. Попробуйте ещё раз.',
      retry: 'Повторить',
      refresh: 'Обновить районы',
    },
    advice: {
      title: 'Что делать сейчас',
      can: 'Можно',
      avoid: 'Избегайте',
      neutral: 'Опубликованное правило отсутствует: пункты появятся только из утверждённой RuleVersion, дословными официальными текстами. Сейчас рекомендаций нет.',
      disclaimer: 'Советы по воздуху носят ориентировочный характер (AC-07) и не заменяют консультацию врача или официальные предупреждения.',
    },
  },
  'uz-Latn': {
    districts: {
      title: 'Toshkent tumanlari',
      geoNote: 'Tuman markazidagi CAMS model bahosi (koordinatalar approximate, please verify) — bu stansiya o‘lchovi ham, shahar bo‘yicha baho ham emas (D-45).',
      rankNote: '24 to‘liq soatlik o‘rtacha PM2.5 bo‘yicha o‘sish tartibida.',
      centerModel: 'tuman markazidagi model',
      source: 'Open-Meteo · CAMS',
      meanLabel: '24 soatlik o‘rtacha',
      selectRow: 'Bu tumanni yuqoridagi kartada ko‘rsatish',
      selectedRow: 'Yuqorida ko‘rsatilgan',
      gaps: 'To‘liq 24 soat yo‘q (model uzilishlari):',
      unavailable: 'Tuman ma’lumotlari mavjud emas.',
      loading: 'Tumanlar yuklanmoqda…',
      failed: 'Tuman ma’lumotlari olinmadi. Qayta urinib ko‘ring.',
      retry: 'Qayta urinish',
      refresh: 'Tumanlarni yangilash',
    },
    advice: {
      title: 'Hozir nima qilish kerak',
      can: 'Mumkin',
      avoid: 'Saqlanish kerak',
      neutral: 'E’lon qilingan qoida yo‘q: bandlar faqat tasdiqlangan RuleVersiondan, so‘zma-so‘z rasmiy matnlar bilan paydo bo‘ladi. Hozir tavsiyalar yo‘q.',
      disclaimer: 'Havo bo‘yicha tavsiyalar taxminiy (AC-07) va shifokor maslahati yoki rasmiy ogohlantirishlarni almashtirmaydi.',
    },
  },
  'uz-Cyrl': {
    districts: {
      title: 'Тошкент туманлари',
      geoNote: 'Туман марказидаги CAMS модель баҳоси (координаталар approximate, please verify) — бу станция ўлчови ҳам, шаҳар бўйича баҳо ҳам эмас (D-45).',
      rankNote: '24 тўлиқ соатлик ўртача PM2.5 бўйича ўсиш тартибида.',
      centerModel: 'туман марказидаги модель',
      source: 'Open-Meteo · CAMS',
      meanLabel: '24 соатлик ўртача',
      selectRow: 'Бу туманни юқоридаги карточда кўрсатиш',
      selectedRow: 'Юқорида кўрсатилган',
      gaps: 'Тўлиқ 24 соат йўқ (модель узилишлари):',
      unavailable: 'Туман маълумотлари мавжуд эмас.',
      loading: 'Туманлар юкланмоқда…',
      failed: 'Туман маълумотлари олинмади. Қайта уриниб кўринг.',
      retry: 'Қайта уриныш',
      refresh: 'Туманларни янгилаш',
    },
    advice: {
      title: 'Ҳозир нима қилиш керак',
      can: 'Мумкин',
      avoid: 'Сақланиш керак',
      neutral: 'Эълон қилинган қоида йўқ: бандлар фақат тасдиқланган RuleVersionдан, сўзма-сўз расмий матнлар билан пайдо бўлади. Ҳозир тавсиялар йўқ.',
      disclaimer: 'Ҳаво бўйича тавсиялар тақминий (AC-07) ва шифокор маслаҳати ёки расмий огоҳлантиришларни алмаштирмайди.',
    },
  },
  en: {
    districts: {
      title: 'Districts of Tashkent',
      geoNote: 'The CAMS model estimate at the district center (coordinates approximate, please verify) — not a station measurement and not the city-wide estimate (D-45).',
      rankNote: 'Ranked ascending by the mean PM2.5 over 24 completed hours.',
      centerModel: 'model at the district center',
      source: 'Open-Meteo · CAMS',
      meanLabel: '24-hour mean',
      selectRow: 'Show this district on the card above',
      selectedRow: 'Shown above',
      gaps: 'No full 24 hours (model gaps):',
      unavailable: 'District data is unavailable.',
      loading: 'Loading districts…',
      failed: 'Could not load the district data. Please try again.',
      retry: 'Retry',
      refresh: 'Refresh districts',
    },
    advice: {
      title: 'What to do now',
      can: 'OK',
      avoid: 'Avoid',
      neutral: 'No published rule yet: items appear only from an approved RuleVersion, as verbatim official texts. There are no recommendations now.',
      disclaimer: 'Air advice is approximate (AC-07) and does not replace a doctor’s consultation or official warnings.',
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

function DistrictsSection({ t, locale, district, onDistrict, result, status, onRetry }) {
  const format = stage4Format(locale);
  const rows = (result?.districts ?? []).filter(row => row.ok)
    .sort((a, b) => a.mean24 - b.mean24);
  const gaps = (result?.districts ?? []).filter(row => !row.ok);
  return (
    <section className="air-stage4" aria-labelledby="air-districts-title">
      <h2 id="air-districts-title" tabIndex={-1}>{t.districts.title}</h2>
      <p className="air-reference">{t.districts.geoNote}</p>
      <p className="air-reference">{t.districts.rankNote}</p>
      {status === 'loading' ? <p className="air-reference" role="status">{t.districts.loading}</p> : null}
      {status === 'ready' && <button type="button" className="button secondary" onClick={onRetry}
        aria-disabled={status === 'loading'}>{t.districts.refresh}</button>}
      {status === 'error' ? (
        <>
          <p className="air-reference" role="alert">{t.districts.failed}</p>
          <button type="button" className="button secondary" onClick={onRetry}>{t.districts.retry}</button>
        </>
      ) : null}
      {status === 'ready' && rows.length === 0 && gaps.length > 0 && (
        <p className="air-reference" role="status">{t.districts.unavailable}</p>
      )}
      {rows.length > 0 && (
        <ol className="air-districts">
          {rows.map(row => {
            const name = districts.find(d => d[0] === row.id)?.[districtLabelColumn(locale)] ?? row.id;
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
                  </span>
                  <span className="air-district-state">{selected ? t.districts.selectedRow : t.districts.selectRow}</span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
      {gaps.length > 0 && (
        <p className="air-district-gaps">
          {t.districts.gaps}{' '}
          {gaps.map(row => districts.find(d => d[0] === row.id)?.[districtLabelColumn(locale)] ?? row.id).join(' · ')}
        </p>
      )}
    </section>
  );
}

function AdviceSection({ t, locale, profile, onProfile }) {
  return (
    <section className="air-stage4" aria-labelledby="air-advice-title">
      <h2 id="air-advice-title">{t.advice.title}</h2>
      <ProfileChips locale={locale} profile={profile} onProfile={onProfile} />
      {/* Two columns appear only when an approved RuleVersion provides verbatim texts;
          until then both columns show the same explicit neutral state (BR-12, AI-G). */}
      <div className="air-advice-columns">
        <div className="air-advice-column" data-kind="can">
          <h3>{t.advice.can}</h3>
          <p>{t.advice.neutral}</p>
        </div>
        <div className="air-advice-column" data-kind="avoid">
          <h3>{t.advice.avoid}</h3>
          <p>{t.advice.neutral}</p>
        </div>
      </div>
      <p className="air-disclaimer">{t.advice.disclaimer}</p>
    </section>
  );
}

export function AirStage4({ locale, active, district, onDistrict, profile, onProfile, onDistrictData }) {
  const base = airStage4Copy[locale] ?? airStage4Copy.ru;
  // Category labels are shared with Stage 3 (single vocabulary, airStage3Copy):
  // airStage4Copy itself does not duplicate them.
  const t = { ...base, categories: (airStage3Copy[locale] ?? airStage3Copy.ru).categories };
  const [result, setResult] = useState(null);
  const [status, setStatus] = useState('idle'); // idle | loading | ready | error
  const request = useRef(0);

  const load = async (bypass = false) => {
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
  };

  useEffect(() => {
    if (!active) return undefined;
    load(false);
    const auto = setInterval(() => load(false), airDistrictsCacheMs);
    return () => { request.current += 1; clearInterval(auto); };
  }, [active]);

  // The hero consumes the loaded district data; the callback is plain, so the
  // parent keeps a single source of truth for the shared district selection.
  useEffect(() => {
    if (status === 'ready' && result) onDistrictData(result);
  }, [status, result, onDistrictData]);

  return (
    <>
      <DistrictsSection t={t} locale={locale} district={district} onDistrict={onDistrict}
        result={result} status={status} onRetry={() => load(true)} />
      <AdviceSection t={t} locale={locale} profile={profile} onProfile={onProfile} />
    </>
  );
}
