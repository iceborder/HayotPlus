// Air Stage 2 — hero of the /air page (D-41…D-45, BR-05, BR-12, AC-07).
// The selector and profile chips sit beside the model summary. Pure helpers
// (count-up, yesterday comparison, EPA band position) are exported for tests.
// Topic cards show model data while exposure advice awaits an approved rule (D-47).
import React, { useEffect, useRef, useState } from 'react';
import { districtLabelColumn, districts } from './districts.js';

// Approximate district centers for CAMS model estimates (D-47, OQ-09/10).
export const AIR_DISTRICT_CENTERS = {
  bektemir: [41.209, 69.339],
  chilonzor: [41.276, 69.199],
  mirobod: [41.287, 69.296],
  'mirzo-ulugbek': [41.345, 69.290],
  olmazor: [41.367, 69.222],
  sergeli: [41.220, 69.245],
  shayxontohur: [41.325, 69.228],
  uchtepa: [41.265, 69.180],
  yakkasaroy: [41.276, 69.249],
  yangihayot: [41.224, 69.305],
  yashnobod: [41.283, 69.352],
  yunusobod: [41.369, 69.288],
};

export const PROFILE_IDS = ['all', 'child', 'asthma', 'pregnant', 'senior', 'athlete'];

// US EPA PM2.5 breakpoint scale (µg/m³) used by the colored band; the last band
// is drawn to 325 so the marker never leaves the strip.
export const AIR_BAND_STOPS = [0, 9, 35.5, 55.5, 125.5, 225.5, 325];
export const AIR_BAND_TICKS = [0, 35, 55, 125, 225];

export function airBandPosition(value) {
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.min(100, Math.round(value / AIR_BAND_STOPS.at(-1) * 1000) / 10);
}

export function percentVsYesterday(hourly, currentTime, pm25) {
  if (!Number.isFinite(pm25) || pm25 < 0 || !Number.isFinite(currentTime)) return null;
  const times = Array.isArray(hourly?.time) ? hourly.time : [];
  const target = currentTime - 24 * 3_600_000;
  const index = times.findIndex(time => Date.parse(`${time}:00+05:00`) === target);
  const yesterday = index >= 0 ? hourly?.pm2_5?.[index] : undefined;
  if (!Number.isFinite(yesterday) || yesterday <= 0) return null;
  return Math.round((pm25 - yesterday) / yesterday * 100);
}

// 600 ms count-up; jumps straight to the value under reduced motion.
export function useCountUp(target, durationMs = 600) {
  const [display, setDisplay] = useState(Number.isFinite(target) ? target : null);
  const current = useRef(display);
  useEffect(() => {
    if (!Number.isFinite(target)) { current.current = null; setDisplay(null); return undefined; }
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      current.current = target; setDisplay(target); return undefined;
    }
    const from = Number.isFinite(current.current) ? current.current : 0;
    if (from === target) return undefined;
    const start = performance.now();
    let raf;
    const step = now => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - (1 - t) ** 3;
      current.current = from + (target - from) * eased;
      setDisplay(current.current);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);
  return display;
}

const airHeroCopy = {
  ru: {
    eyebrow: 'Воздух · Ташкент',
    cityWide: 'Общегородская оценка · модель CAMS · Open-Meteo',
    district: 'Район',
    cityOption: 'Город · все районы',
    districtNote: 'Выбор сохраняется в браузере и меняет модельную оценку в карточке PM2.5.',
    profiles: { all: 'Все', child: 'Ребёнок', asthma: 'Астма', pregnant: 'Беременность', senior: 'Пожилые', athlete: 'Спортсмен' },
    profilesLabel: 'Профиль здоровья (справочно)',
    cardWalk: 'Прогулка',
    cardWindows: 'Проветривание',
    cardMask: 'Маска',
    cardsTitle: 'Данные для трёх ситуаций',
    cardWalkData: 'Текущая оценка PM2.5',
    cardWindowsData: 'Изменение PM2.5 к тому же часу вчера',
    cardMaskData: 'Справочный AQI за 24 часа',
    cardMissing: 'Данных пока нет',
    cardsPending: 'Рекомендации для выбранного профиля появятся после утверждения.',
    districtCta: 'Выбрать район',
    method: 'Методика и источники',
    bandLabel: 'Шкала PM2.5 по порогам US EPA, 0–325 µg/m³; маркер — текущая оценка',
    sparkLabel: 'PM2.5 за последние 24 часа модели и текущая точка, без прогноза',
    vsYesterday: percent => `К тому же часу вчера: ${percent > 0 ? '+' : ''}${percent} %`,
    vsYesterdayNeutral: 'Нет данных за тот же час вчера.',
  },
  'uz-Latn': {
    eyebrow: 'Havo · Toshkent',
    cityWide: 'Shahar bo‘yicha baho · CAMS modeli · Open-Meteo',
    district: 'Tuman',
    cityOption: 'Shahar · barcha tumanlar',
    districtNote: 'Tanlov brauzerda saqlanadi va PM2.5 kartasidagi model bahosini o‘zgartiradi.',
    profiles: { all: 'Barchasi', child: 'Bola', asthma: 'Astma', pregnant: 'Homiladorlik', senior: 'Keksalari', athlete: 'Sportchi' },
    profilesLabel: 'Salomatlik profili (ma’lumot uchun)',
    cardWalk: 'Sayr',
    cardWindows: 'Shamollatish',
    cardMask: 'Niqob',
    cardsTitle: 'Uch holat uchun ma’lumot',
    cardWalkData: 'Joriy PM2.5 bahosi',
    cardWindowsData: 'PM2.5 kechagi shu soatga nisbatan',
    cardMaskData: '24 soatlik ma’lumotnoma AQI',
    cardMissing: 'Hozircha ma’lumot yo‘q',
    cardsPending: 'Tanlangan profil bo‘yicha tavsiyalar tasdiqlangach paydo bo‘ladi.',
    districtCta: 'Tumanni tanlash',
    method: 'Metodika va manbalar',
    bandLabel: 'US EPA chegara nuqtalari bo‘yicha PM2.5 shkalasi, 0–325 µg/m³; belgi — joriy baho',
    sparkLabel: 'Modelning oxirgi 24 soatlik PM2.5 va joriy nuqta, prognozsiz',
    vsYesterday: percent => `Kechagi shu soatga nisbatan: ${percent > 0 ? '+' : ''}${percent} %`,
    vsYesterdayNeutral: 'Kechagi shu soat ma’lumoti yo‘q.',
  },
  'uz-Cyrl': {
    eyebrow: 'Ҳаво · Тошкент',
    cityWide: 'Шаҳар бўйича баҳо · CAMS модели · Open-Meteo',
    district: 'Туман',
    cityOption: 'Шаҳар · барча туманлар',
    districtNote: 'Танлов браузерда сақланади ва PM2.5 карточкасидаги модель баҳосини ўзгартиради.',
    profiles: { all: 'Ҳаммаси', child: 'Бола', asthma: 'Астма', pregnant: 'Ҳомиладорлик', senior: 'Кексалар', athlete: 'Спортчи' },
    profilesLabel: 'Саломатлик профили (маълумот учун)',
    cardWalk: 'Сайр',
    cardWindows: 'Шамоллатиш',
    cardMask: 'Ниқоб',
    cardsTitle: 'Уч ҳолат учун маълумот',
    cardWalkData: 'Жорий PM2.5 баҳоси',
    cardWindowsData: 'PM2.5 кечаги шу соатга нисбатан',
    cardMaskData: '24 соатлик маълумотнома AQI',
    cardMissing: 'Ҳозирча маълумот йўқ',
    cardsPending: 'Танланган профиль бўйича тавсиялар тасдиқлангач пайдо бўлади.',
    districtCta: 'Туманни танлаш',
    method: 'Методика ва манбалар',
    bandLabel: 'US EPA чегара нуқталари бўйича PM2.5 шкаласи, 0–325 µg/m³; белги — жорий баҳо',
    sparkLabel: 'Моделнинг охирги 24 соатлик PM2.5 ва жорий нуқта, прогнозсиз',
    vsYesterday: percent => `Кечаги шу соатга нисбатан: ${percent > 0 ? '+' : ''}${percent} %`,
    vsYesterdayNeutral: 'Кечаги шу соат маълумоти йўқ.',
  },
  en: {
    eyebrow: 'Air · Tashkent',
    cityWide: 'City-wide estimate · CAMS model · Open-Meteo',
    district: 'District',
    cityOption: 'City · all districts',
    districtNote: 'Your choice is saved in this browser and changes the model estimate in the PM2.5 card.',
    profiles: { all: 'Everyone', child: 'Child', asthma: 'Asthma', pregnant: 'Pregnancy', senior: 'Seniors', athlete: 'Athlete' },
    profilesLabel: 'Health profile (reference)',
    cardWalk: 'Walk',
    cardWindows: 'Ventilation',
    cardMask: 'Mask',
    cardsTitle: 'Air data for three situations',
    cardWalkData: 'Current PM2.5 estimate',
    cardWindowsData: 'PM2.5 change from the same hour yesterday',
    cardMaskData: '24-hour reference AQI',
    cardMissing: 'No data yet',
    cardsPending: 'Recommendations for the selected profile will appear once approved.',
    districtCta: 'Choose district',
    method: 'Method and sources',
    bandLabel: 'PM2.5 scale on US EPA breakpoints, 0–325 µg/m³; the marker is the current estimate',
    sparkLabel: 'PM2.5 of the model’s last 24 hours and the current point, no forecast',
    vsYesterday: percent => `Same hour yesterday: ${percent > 0 ? '+' : ''}${percent}%`,
    vsYesterdayNeutral: 'No data for the same hour yesterday.',
  },
};

const icons = {
  walk: 'M13 4.5a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2ZM9 22l2.2-6-2.4-2.2.8-4.6 3 1 2 3 2.8.8M11 8.6 8.8 10 7 13.4M14.5 16l2 6M7.5 18.5 6 22',
  window: 'M4 4h16v16H4V4Zm0 5.5h16M4 15h16M12 4v16',
  mask: 'M4 10c0-1 1-2 2.5-2h11C19 8 20 9 20 10v3c0 3.5-3.5 6-8 6s-8-2.5-8-6v-3Zm3.5-1v4m9-4v4M9 13h6',
};

function CardIcon({ name, label }) {
  return (
    <svg className="air-advice-icon" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={icons[name]} /><title>{label}</title>
    </svg>
  );
}

export function AirBand({ value, label }) {
  const position = airBandPosition(value);
  const widths = AIR_BAND_STOPS.slice(1).map((stop, index) => stop - AIR_BAND_STOPS[index]);
  const colors = ['good', 'moderate', 'sensitive', 'unhealthy', 'very-unhealthy', 'hazardous'];
  return (
    <div className="air-band" role="img" aria-label={label}>
      <div className="air-band-strip" aria-hidden="true">
        {widths.map((width, index) => (
          <span key={colors[index]} className="air-band-seg"
            style={{ inlineSize: `${width / AIR_BAND_STOPS.at(-1) * 100}%`, background: `var(--aqi-${colors[index]})` }} />
        ))}
        {position !== null && <span className="air-band-marker" style={{ insetInlineStart: `${position}%` }} />}
      </div>
      <div className="air-band-ticks" aria-hidden="true">
        {AIR_BAND_TICKS.map(tick => (
          <span key={tick} style={{ insetInlineStart: `${tick / AIR_BAND_STOPS.at(-1) * 100}%` }}>{tick}</span>
        ))}
        <span className="air-band-end">{AIR_BAND_STOPS.at(-1)}</span>
      </div>
    </div>
  );
}

export function Sparkline({ values, current, label }) {
  const series = [...(values ?? []).filter(value => value === null || Number.isFinite(value)), current]
    .slice(-25);
  const max = Math.max(...series.filter(value => value !== null && Number.isFinite(value)), 0);
  return (
    <div className="air-spark" role="img" aria-label={label}>
      {series.map((value, index) => {
        const last = index === series.length - 1;
        return (
          <span key={index} className="air-spark-slot" data-gap={value === null || !Number.isFinite(value) ? 'true' : undefined}
            data-current={last && Number.isFinite(value) ? 'true' : undefined}
            style={value === null || !Number.isFinite(value) ? undefined
              : { blockSize: `${Math.max(4, Math.round(value / max * 100))}%` }} />
        );
      })}
    </div>
  );
}

export function ProfileChips({ locale, profile, onProfile }) {
  const t = airHeroCopy[locale] ?? airHeroCopy.ru;
  return (
    <fieldset className="air-profiles">
      <legend>{t.profilesLabel}</legend>
      {PROFILE_IDS.map(id => (
        <button key={id} type="button" className="air-profile-chip" aria-pressed={profile === id}
          onClick={() => onProfile(id)}>{t.profiles[id]}</button>
      ))}
    </fieldset>
  );
}

export function AirHeroAside({ locale, district, onDistrict, profile, onProfile }) {
  const t = airHeroCopy[locale] ?? airHeroCopy.ru;

  // The CTA leads to the districts section itself: it scrolls to and focuses the
  // section heading instead of the select (stage 4 acceptance).
  const focusDistrict = () => {
    const heading = document.getElementById('air-districts-title');
    heading?.scrollIntoView({ block: 'start' });
    heading?.focus({ preventScroll: true });
  };

  return (
    <div className="air-hero-aside">
      <label className="air-hero-district">
        <span id="air-district-label">{t.district}</span>
        <select id="air-district-select" aria-labelledby="air-district-label" aria-describedby="air-district-note"
          value={district} onChange={event => onDistrict(event.target.value)}>
          <option value="">{t.cityOption}</option>
          {districts.map(row => <option value={row[0]} key={row[0]}>{row[districtLabelColumn(locale)]}</option>)}
        </select>
        <small id="air-district-note">{t.districtNote}</small>
      </label>
      <ProfileChips locale={locale} profile={profile} onProfile={onProfile} />
      <div className="air-hero-ctas">
        <button type="button" className="button primary air-cta" onClick={focusDistrict}>{t.districtCta}</button>
        <a className="button secondary air-cta" href="#air-methods-title">{t.method}</a>
      </div>
    </div>
  );
}

export function AirTopicCards({ locale, scope, time, current, change, aqi, category }) {
  const t = airHeroCopy[locale] ?? airHeroCopy.ru;
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const percent = new Intl.NumberFormat(locale, { style: 'percent', signDisplay: 'exceptZero' });
  const cards = [
    ['walk', t.cardWalk, t.cardWalkData, current !== null ? `${number.format(current)} µg/m³` : null],
    ['window', t.cardWindows, t.cardWindowsData, change !== null ? percent.format(change / 100) : null],
    ['mask', t.cardMask, t.cardMaskData, aqi !== null && category ? `${number.format(aqi)} · ${category}` : null],
  ];

  return (
    <section className="air-stage4" aria-labelledby="air-topic-title">
      <h2 id="air-topic-title">{t.cardsTitle}</h2>
      <p className="air-reference">{scope ?? t.cityWide}{time && <> · {time}</>}</p>
      <ul className="air-advice-cards">
        {cards.map(([icon, title, label, value]) => (
          <li key={icon} className="air-advice-card">
            <CardIcon name={icon} label={title} />
            <h3>{title}</h3>
            <p>{label}</p>
            <strong>{value ?? t.cardMissing}</strong>
          </li>
        ))}
      </ul>
      <p className="air-reference">{t.cardsPending}</p>
    </section>
  );
}
