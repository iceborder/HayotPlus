import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HomeOverview, isEnvironmentReady, useHomeEnvironment } from './home-overview.jsx';
import { HayotBrand, HeroCaption, HeroStory } from './home-hero.jsx';
import { DailyTips } from './home-tips.jsx';
import { ForecastCalendar } from './home-forecast.jsx';
import { getDailyAdvice } from './daily-advice.js';
import { guideLabels } from './guide-pages.jsx';
import { pageHref } from './routes.js';
import { PrivacyHistory } from './privacy-history.jsx';
import { HomeShortcuts, useDistrictPreference } from './home-polish.jsx';
import { tashkentModelTime } from './home-environment.js';
import {
  airHistory, airStage1BypassCooldownMs, airStage1CacheMs, compareToWho, getFreshness,
  loadAirStage1, WHO_PM25_DAILY,
} from './air-stage1.js';
import { labels } from './updates.js';
import { AirBand, AirHeroAside, Sparkline, percentVsYesterday, useCountUp } from './air-hero.jsx';
import { AirStage3 } from './air-stage3.jsx';
import { AirStage4 } from './air-stage4.jsx';
import { AirStage5 } from './air-stage5.jsx';
import { districtLabelColumn, districts } from './districts.js';
import { pm25ToAqi } from './home-conditions.js';

// Static demo build (VITE_HAYOTPLUS_STATIC_DEMO=1, only when set explicitly at build
// time): server-backed personal surfaces are hidden instead of imitating a subscription.
const staticDemo = import.meta.env.VITE_HAYOTPLUS_STATIC_DEMO === '1';

// Stage 6 dev-only synthetic preview: ?pm25=<number> is honoured only in the Vite dev
// server. It renders an explicitly marked colour preview, fully separate from the real
// payload — it never feeds advice, Share, notifications or any backend request.
// Production builds ignore the parameter completely.
function devPreviewValue() {
  if (!import.meta.env.DEV) return null;
  const raw = new URLSearchParams(window.location.search).get('pm25');
  if (raw === null || raw.trim() === '') return null;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0 || value > 1000) return null;
  return value;
}

export function Home({ locale, active }) {
  const environment = useHomeEnvironment(active);
  const { air, weather, retryAir, retryWeather, now } = environment;
  const [district, selectDistrict] = useDistrictPreference();
  const [profiles, setProfiles] = useState([]);
  const readyModel = state => isEnvironmentReady(state, now) ? { ...state.data, referenceTime: now } : null;
  const weatherModel = readyModel(weather);
  const airModel = readyModel(air);
  const advice = getDailyAdvice(weatherModel, airModel, { cautious: profiles.length > 0 });
  const loading = air.status === 'loading' || weather.status === 'loading';
  return (
    <>
      <section className="hero" aria-labelledby="headline">
            <div className="hero-image"></div>
            <div className="wrap hero-content">
              <HeroStory locale={locale} advice={advice} loading={loading} />
              <div className="hero-overview-stack">
                <HomeOverview locale={locale} active={active} environment={environment}
                  district={district} onDistrict={selectDistrict} profiles={profiles} onProfiles={setProfiles} />
                <DailyTips items={advice} locale={locale} loading={loading} />
              </div>
            </div>
            <HeroCaption locale={locale} />
          </section>
          <HomeShortcuts locale={locale} />
          <ForecastCalendar locale={locale} now={now}
            weather={{ data: weatherModel, loading: weather.status === 'loading', retry: retryWeather }}
            air={{ data: airModel, loading: air.status === 'loading', retry: retryAir }} />
    </>
  );
}

// Air Stage 1: every number is a CAMS model estimate through Open-Meteo, never an
// observation or synthetic sample (BR-05, D-42). The reference AQI uses the mean of
// 24 completed Tashkent hours and is hidden when the model has a gap. Stage 1 carries
// no exposure advice; the WHO comparison is a reference only (AI-G, D-41).
const airCopy = {
  ru: {
    eyebrow: 'Воздух',
    title: 'Что в воздухе сегодня?',
    body: 'Концентрация мелких частиц в воздухе в центре Ташкента по расчёту CAMS.',
    currentLabel: 'Оценка PM2.5',
    timeLabel: 'Время оценки по Ташкенту',
    estimate: 'Модельная оценка · Open-Meteo · CAMS',
    fresh: 'Свежая оценка',
    stale: 'Устаревшая оценка',
    expired: 'Оценка устарела. Повторите запрос.',
    noData: 'Недоступно',
    loading: 'Загрузка…',
    updated: 'Обновлено только что',
    failed: 'Не удалось получить данные. Попробуйте ещё раз.',
    refresh: 'Обновить данные',
    retry: 'Повторить',
    cooldown: seconds => `Обновить через ${seconds} с`,
    aqi24: (index, category) => `Справочный AQI по среднему за 24 часа: ${index} · ${category}`,
    aqiHidden: 'Справочный AQI за 24 часа скрыт: в модели есть пропуск часа.',
    whoAbove: (ratio, guideline) => `в ${ratio} раза выше ориентира ВОЗ · ${guideline} µg/m³ (24 ч)`,
    whoBelow: guideline => `ниже ориентира ВОЗ · ${guideline} µg/m³ (24 ч)`,
    whoEqual: guideline => `на уровне ориентира ВОЗ · ${guideline} µg/m³ (24 ч)`,
    aqi24Label: 'Справочный AQI · 24 ч',
    vsYesterday: percent => `К тому же часу вчера: ${percent > 0 ? '+' : ''}${percent} %`,
    vsYesterdayNeutral: 'Нет данных за тот же час вчера.',
    bandLabel: 'Шкала PM2.5 по порогам US EPA, 0–325 µg/m³; маркер — текущая оценка',
    sparkLabel: 'PM2.5 за последние 24 часа модели и текущая точка, без прогноза',
    share: 'Поделиться',
    shareText: (value, category) => `Ташкент: PM2.5 ${value} µg/m³${category ? ` · ${category}` : ''} · модельная оценка Open-Meteo (CAMS)`,
    shareDone: 'Сводка скопирована в буфер обмена.',
    shareError: 'Не удалось скопировать ссылку.',
    close: 'Закрыть',
    heroDistrictLabel: 'PM2.5 · район',
    heroDistrictUnavailable: 'Для этого района нет полных 24 часов — значение скрыто (D-42).',
    heroDistrictSource: name => `Район «${name}» · модель в центре района · CAMS · Open-Meteo (координаты approximate, please verify)`,
    devPreview: (value, category) => `Синтетический предпросмотр (только dev): PM2.5 ${value} µg/m³ · ${category}. Не фактические данные: не влияет на советы, Share и оповещения.`,
    heroShareText: (name, value, category) => `Ташкент, район «${name}»: PM2.5 ${value} µg/m³${category ? ` · ${category}` : ''} · модель в центре района · CAMS (Open-Meteo)`,
    categories: { good: 'Хороший', moderate: 'Умеренный', sensitive: 'Вредно для чувствительных групп', unhealthy: 'Вредный', 'very-unhealthy': 'Очень вредный', hazardous: 'Опасный' },
  },
  'uz-Latn': {
    eyebrow: 'Havo',
    title: 'Bugun havo qanday?',
    body: 'Toshkent markazi havosidagi mayda zarrachalar miqdori CAMS modeli asosida baholanadi.',
    currentLabel: 'PM2.5 bahosi',
    timeLabel: 'Baholash vaqti, Toshkent',
    estimate: 'Model bahosi · Open-Meteo · CAMS',
    fresh: 'Yangi baho',
    stale: 'Eskirgan baho',
    expired: 'Baho eskirgan. Qayta urinib ko‘ring.',
    noData: 'Mavjud emas',
    loading: 'Yuklanmoqda…',
    updated: 'Hozirgina yangilandi',
    failed: 'Ma’lumot olinmadi. Qayta urinib ko‘ring.',
    refresh: 'Ma’lumotni yangilash',
    retry: 'Qayta urinish',
    cooldown: seconds => `${seconds} soniyadan keyin yangilanadi`,
    aqi24: (index, category) => `Sutkalik o‘rtacha bo‘yicha ma’lumot AQI: ${index} · ${category}`,
    aqiHidden: 'Sutkalik ma’lumot AQI yashirildi: modelda bir soatlik uzilish bor.',
    whoAbove: (ratio, guideline) => `VOZ ko‘rsatkichidan ${ratio} baravar yuqori · ${guideline} µg/m³ (24 soat)`,
    whoBelow: guideline => `VOZ ko‘rsatkichidan past · ${guideline} µg/m³ (24 soat)`,
    whoEqual: guideline => `VOZ ko‘rsatkichi darajasida · ${guideline} µg/m³ (24 soat)`,
    aqi24Label: 'Ma’lumot AQI · 24 soat',
    vsYesterday: percent => `Kechagi shu soatga nisbatan: ${percent > 0 ? '+' : ''}${percent} %`,
    vsYesterdayNeutral: 'Kechagi shu soat ma’lumoti yo‘q.',
    bandLabel: 'US EPA chegara nuqtalari bo‘yicha PM2.5 shkalasi, 0–325 µg/m³; belgi — joriy baho',
    sparkLabel: 'Modelning oxirgi 24 soatlik PM2.5 va joriy nuqta, prognozsiz',
    share: 'Ulashish',
    shareText: (value, category) => `Toshkent: PM2.5 ${value} µg/m³${category ? ` · ${category}` : ''} · Open-Meteo model bahosi (CAMS)`,
    shareDone: 'Xulosa buferga nusxalendi.',
    shareError: 'Havolani nusxalash amalga oshmadi.',
    close: 'Yopish',
    heroDistrictLabel: 'PM2.5 · tuman',
    heroDistrictUnavailable: 'Bu tuman uchun to‘liq 24 soat yo‘q — qiymat yashirilgan (D-42).',
    heroDistrictSource: name => `«${name}» tumani · tuman markazidagi model · CAMS · Open-Meteo (koordinatalar approximate, please verify)`,
    devPreview: (value, category) => `Sintetik ko‘rish (faqat dev): PM2.5 ${value} µg/m³ · ${category}. Haqiqiy ma’lumot emas: tavsiyalar, Share va bildirishnomalarga ta’sir qilmaydi.`,
    heroShareText: (name, value, category) => `Toshkent, «${name}» tumani: PM2.5 ${value} µg/m³${category ? ` · ${category}` : ''} · tuman markazidagi model · CAMS (Open-Meteo)`,
    categories: { good: 'Yaxshi', moderate: 'O‘rtacha', sensitive: 'Sezgir guruhlar uchun zararli', unhealthy: 'Zararli', 'very-unhealthy': 'Juda zararli', hazardous: 'Xavfli' },
  },
  'uz-Cyrl': {
    eyebrow: 'Ҳаво',
    title: 'Бугун ҳаво қандай?',
    body: 'Тошкент маркази ҳавосидаги майда заррачалар миқдори CAMS модели асосида баҳоланади.',
    currentLabel: 'PM2.5 баҳоси',
    timeLabel: 'Баҳолаш вақти, Тошкент',
    estimate: 'Модель баҳоси · Open-Meteo · CAMS',
    fresh: 'Янги баҳо',
    stale: 'Эскирган баҳо',
    expired: 'Баҳо эскирган. Қайта уриниб кўринг.',
    noData: 'Мавжуд эмас',
    loading: 'Юкланмоқда…',
    updated: 'Ҳозиргина янгиланди',
    failed: 'Маълумот олинмади. Қайта уриниб кўринг.',
    refresh: 'Маълумотни янгилаш',
    retry: 'Қайта уриниш',
    cooldown: seconds => `${seconds} сониядан кейин янгиланади`,
    aqi24: (index, category) => `Суткалик ўртача бўйича маълумот AQI: ${index} · ${category}`,
    aqiHidden: 'Суткалик маълумот AQI яширилди: модельда бир соатлик узилиш бор.',
    whoAbove: (ratio, guideline) => `ВОЗ кўрсаткичидан ${ratio} марта юқори · ${guideline} µg/m³ (24 соат)`,
    whoBelow: guideline => `ВОЗ кўрсаткичидан паст · ${guideline} µg/m³ (24 соат)`,
    whoEqual: guideline => `ВОЗ кўрсаткичи даражасида · ${guideline} µg/m³ (24 соат)`,
    aqi24Label: 'Маълумот AQI · 24 соат',
    vsYesterday: percent => `Кечаги шу соатга нисбатан: ${percent > 0 ? '+' : ''}${percent} %`,
    vsYesterdayNeutral: 'Кечаги шу соат маълумоти йўқ.',
    bandLabel: 'US EPA чегара нуқталари бўйича PM2.5 шкаласи, 0–325 µg/m³; белги — жорий баҳо',
    sparkLabel: 'Моделнинг охирги 24 соатлик PM2.5 ва жорий нуқта, прогнозсиз',
    share: 'Улашиш',
    shareText: (value, category) => `Тошкент: PM2.5 ${value} µg/m³${category ? ` · ${category}` : ''} · Open-Meteo модель баҳоси (CAMS)`,
    shareDone: 'Хулоса буферга нусхаланди.',
    shareError: 'Ҳаволани нусхалаш амалга ошмади.',
    close: 'Ёпиш',
    heroDistrictLabel: 'PM2.5 · туман',
    heroDistrictUnavailable: 'Бу туман учун тўлиқ 24 соат йўқ — қиймат яширилган (D-42).',
    heroDistrictSource: name => `«${name}» тумани · туман марказидаги модель · CAMS · Open-Meteo (координаталар approximate, please verify)`,
    devPreview: (value, category) => `Синтетик кўриш (фақат dev): PM2.5 ${value} µg/m³ · ${category}. Ҳақиқий маълумот эмас: тавсиялар, Share ва билдиришномаларга таъсир қилмайди.`,
    heroShareText: (name, value, category) => `Тошкент, «${name}» тумани: PM2.5 ${value} µg/m³${category ? ` · ${category}` : ''} · туман марказидаги модель · CAMS (Open-Meteo)`,
    categories: { good: 'Яхши', moderate: 'Ўртача', sensitive: 'Сезгир гуруҳлар учун зарарли', unhealthy: 'Зарарли', 'very-unhealthy': 'Жуда зарарли', hazardous: 'Хавфли' },
  },
  en: {
    eyebrow: 'Air',
    title: 'What’s in the air today?',
    body: 'The concentration of fine particles in central Tashkent, estimated by the CAMS model.',
    currentLabel: 'PM2.5 estimate',
    timeLabel: 'Estimate valid at, Tashkent time',
    estimate: 'Model estimate · Open-Meteo · CAMS',
    fresh: 'Fresh estimate',
    stale: 'Stale estimate',
    expired: 'Estimate outdated. Please retry.',
    noData: 'Unavailable',
    loading: 'Loading…',
    updated: 'Updated just now',
    failed: 'Could not load the data. Please try again.',
    refresh: 'Refresh data',
    retry: 'Retry',
    cooldown: seconds => `Refresh in ${seconds} s`,
    aqi24: (index, category) => `Reference AQI for the 24-hour mean: ${index} · ${category}`,
    aqiHidden: 'The 24-hour reference AQI is hidden: the model has an hour gap.',
    whoAbove: (ratio, guideline) => `${ratio}× above the WHO guideline · ${guideline} µg/m³ (24 h)`,
    whoBelow: guideline => `below the WHO guideline · ${guideline} µg/m³ (24 h)`,
    whoEqual: guideline => `at the WHO guideline · ${guideline} µg/m³ (24 h)`,
    aqi24Label: 'Reference AQI · 24 h',
    vsYesterday: percent => `Same hour yesterday: ${percent > 0 ? '+' : ''}${percent}%`,
    vsYesterdayNeutral: 'No data for the same hour yesterday.',
    bandLabel: 'PM2.5 scale on US EPA breakpoints, 0–325 µg/m³; the marker is the current estimate',
    sparkLabel: 'PM2.5 of the model’s last 24 hours and the current point, no forecast',
    share: 'Share',
    shareText: (value, category) => `Tashkent: PM2.5 ${value} µg/m³${category ? ` · ${category}` : ''} · Open-Meteo model estimate (CAMS)`,
    shareDone: 'The summary is copied to the clipboard.',
    shareError: 'The link could not be copied.',
    close: 'Close',
    heroDistrictLabel: 'PM2.5 · district',
    heroDistrictUnavailable: 'No full 24 hours for this district — the value is hidden (D-42).',
    heroDistrictSource: name => `${name} district · model at the district center · CAMS · Open-Meteo (coordinates approximate, please verify)`,
    devPreview: (value, category) => `Synthetic preview (dev only): PM2.5 ${value} µg/m³ · ${category}. Not actual data: it does not affect advice, Share or notifications.`,
    heroShareText: (name, value, category) => `Tashkent, ${name} district: PM2.5 ${value} µg/m³${category ? ` · ${category}` : ''} · model at the district center · CAMS (Open-Meteo)`,
    categories: { good: 'Good', moderate: 'Moderate', sensitive: 'Unhealthy for sensitive groups', unhealthy: 'Unhealthy', 'very-unhealthy': 'Very unhealthy', hazardous: 'Hazardous' },
  },
};

function airFormat(locale) {
  const relativeTime = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  return {
    time: new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tashkent' }).format,
    number: new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format,
    relative: (value, unit) => relativeTime.format(value, unit),
  };
}

function AirSkeleton() {
  return (
    <div className="air-skeleton" aria-hidden="true">
      <span className="air-skeleton-line air-skeleton-reading" />
      <span className="air-skeleton-line air-skeleton-wide" />
      <span className="air-skeleton-line air-skeleton-narrow" />
    </div>
  );
}

export function Air({ locale, active = true }) {
  const t = airCopy[locale] ?? airCopy.ru;
  const glossary = labels(locale);
  const format = useMemo(() => airFormat(locale), [locale]);
  const [entry, setEntry] = useState(null);
  const [status, setStatus] = useState('loading');
  const [now, setNow] = useState(() => Date.now());
  const [refreshUntil, setRefreshUntil] = useState(0);
  const [manualSuccess, setManualSuccess] = useState(false);
  const request = useRef(0);

  const load = useCallback(async (bypass, manual = false) => {
    const id = ++request.current;
    setStatus('loading');
    setManualSuccess(false);
    try {
      const result = await loadAirStage1({ bypass });
      if (id !== request.current) return;
      setEntry(result);
      setStatus('ready');
      setNow(Date.now());
      setManualSuccess(manual);
    } catch {
      if (id !== request.current) return;
      setEntry(null);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    if (!active) return undefined;
    load(false);
    const auto = setInterval(() => load(true), airStage1CacheMs);
    return () => {
      request.current++;
      clearInterval(auto);
    };
  }, [active, load]);

  const cooldown = Math.max(0, Math.ceil((refreshUntil - now) / 1000));
  const coolingDown = cooldown > 0;
  useEffect(() => {
    if (!active) return undefined;
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, coolingDown ? 1000 : 15_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [active, coolingDown]);

  const refresh = () => {
    const clickedAt = Date.now();
    if (status === 'loading' || clickedAt < refreshUntil) return;
    setNow(clickedAt);
    setRefreshUntil(clickedAt + airStage1BypassCooldownMs);
    load(true, true);
  };

  const data = entry?.data ?? null;
  const current = data?.current ?? null;
  const currentTime = current ? tashkentModelTime(current.time) : NaN;
  const freshness = current ? getFreshness(currentTime, now) : { state: 'unknown', ageMinutes: null };
  const pm25 = current?.pm2_5;
  // A stale estimate is labelled, never shown as current; past three hours it is hidden (AC-07).
  const expired = freshness.state === 'expired';
  const showReading = Number.isFinite(pm25) && pm25 >= 0 && !expired && freshness.state !== 'unknown';
  const history = showReading ? airHistory(data.hourly, currentTime) : null;
  const aqi = history?.aqi ?? null;
  const who = history?.average != null ? compareToWho(history.average) : null;
  // Air Stage 2 hero: same city-wide estimate, WHO comparison from 24 completed hours,
  // past hourly points only; the district preference lives inside the hero (D-45).
  const whoText = who?.daily
    ? (who.daily.ratio > 1 ? t.whoAbove(format.number(who.daily.ratio), WHO_PM25_DAILY)
      : who.daily.ratio < 1 ? t.whoBelow(WHO_PM25_DAILY) : t.whoEqual(WHO_PM25_DAILY))
    : null;
  const historyValues = history?.values ?? null;
  const ageText = freshness.ageMinutes === null ? '' : freshness.ageMinutes < 120
    ? format.relative(-freshness.ageMinutes, 'minute')
    : format.relative(-Math.floor(freshness.ageMinutes / 60), 'hour');
  // Air Stage 4: shared district/profile state. With a district selected the hero
  // shows that district's own center-model estimate or an explicit unavailable
  // state — city-wide values are never assigned to it (D-45).
  const [district, selectDistrict] = useDistrictPreference();
  const [profile, setProfile] = useState('all');
  const [districtData, setDistrictData] = useState(null);
  const districtActive = Boolean(district);
  const selectedDistrict = districtActive ? (districtData?.districts ?? []).find(row => row.id === district) ?? null : null;
  const districtReady = Boolean(selectedDistrict?.ok);
  const heroPm25 = districtActive ? (districtReady ? selectedDistrict.mean24 : null) : pm25;
  // The district hero uses strictly its own freshness, gaps and source: a null mean
  // never becomes zero, and a figure older than three hours is hidden (AC-07).
  const displayFreshness = districtActive && selectedDistrict?.time ? getFreshness(selectedDistrict.time, now) : freshness;
  const heroShow = districtActive
    ? districtReady && displayFreshness.state !== 'expired' && displayFreshness.state !== 'unknown'
    : showReading;
  const heroAge = displayFreshness.ageMinutes === null ? '' : displayFreshness.ageMinutes < 120
    ? format.relative(-displayFreshness.ageMinutes, 'minute')
    : format.relative(-Math.floor(displayFreshness.ageMinutes / 60), 'hour');
  const districtName = districtActive ? districts.find(d => d[0] === district)?.[districtLabelColumn(locale)] ?? district : null;
  // Stage 5 CTA: the Sensitive+ highlight uses the actual, non-expired category of
  // the hero's current geography — the selected district's own category or the city
  // card's 24-hour AQI while the city figure is shown.
  const highlightCategory = districtActive
    ? (heroShow && selectedDistrict.category ? selectedDistrict.category : null)
    : (showReading && aqi ? aqi.category : null);
  const devValue = devPreviewValue();
  const devCategory = devValue === null ? null : pm25ToAqi(devValue)?.category ?? null;
  const chipText = displayFreshness.state === 'fresh' ? t.fresh
    : displayFreshness.state === 'aging' ? heroAge
      : displayFreshness.state === 'stale' || displayFreshness.state === 'expired' ? `${t.stale} · ${heroAge}` : t.noData;
  const chipClass = displayFreshness.state === 'expired' ? 'expired' : displayFreshness.state === 'unknown' ? 'unavailable' : displayFreshness.state;
  const waiting = status === 'loading';
  const failed = status === 'error';
  const message = waiting ? t.loading : failed ? t.failed : expired ? t.expired
    : manualSuccess && coolingDown ? t.updated : '';
  const animated = useCountUp(heroShow ? heroPm25 : NaN);
  const vsYesterday = showReading && data ? percentVsYesterday(data.hourly, currentTime, pm25) : null;
  const dialogRef = useRef(null);
  const [shareStatus, setShareStatus] = useState('');
  const share = async () => {
    if (!heroShow) return;
    // The brief follows the shown geography: a selected district shares its own
    // center-model value, the city share never replaces it (D-45/D-47).
    const text = districtActive
      ? t.heroShareText(districtName, format.number(heroPm25), selectedDistrict.category ? t.categories[selectedDistrict.category] : null)
      : t.shareText(format.number(pm25), aqi ? t.categories[aqi.category] : null);
    try { await navigator.clipboard.writeText(text); setShareStatus(t.shareDone); }
    catch { setShareStatus(t.shareError); }
  };

  return (
    <>
    <section className="air-hero" id="air" aria-labelledby="air-page-title">
      {/* Stage 6: the data card is first in the DOM, so in the single-column layout
          (≤1200px, 150/200%) it is first visually with the same keyboard order. */}
      <div className="air-hero-right panel air-panel air-hero-card" aria-busy={waiting}>
        <div className="air-data">
          {waiting && !data ? <AirSkeleton /> : (
            <>
              <p className="air-marker">
                <span className={`air-freshness ${chipClass}`} data-air-freshness={freshness.state}>{chipText}</span>
              </p>
              {heroShow ? (
                <>
                  <p className="air-reading-label">{districtActive ? t.heroDistrictLabel : t.currentLabel}</p>
                  <p className="reading" id="reading" aria-label={`${format.number(heroPm25)} µg/m³`}>
                    <span aria-hidden="true">{format.number(animated)}</span> <small>µg/m³</small>
                  </p>
                </>
              ) : (
                <>
                  <p className="air-reading-label">{districtActive ? t.heroDistrictLabel : t.currentLabel}</p>
                  <p className="reading" id="reading">{districtActive ? t.heroDistrictUnavailable : t.noData}</p>
                </>
              )}
              {districtActive && <p className="air-reference">{t.heroDistrictSource(districtName)}</p>}
              {!districtActive && aqi && (
                <p className="air-aqi-line">
                  <span className="air-aqi-chip" data-aqi={aqi.category}
                    style={{ color: `var(--aqi-${aqi.category})`, borderColor: `var(--aqi-${aqi.category})` }}>{format.number(aqi.index)}</span>
                  {' '}<span>{t.aqi24Label} · {t.categories[aqi.category]}</span>
                </p>
              )}
              {!districtActive && !aqi && history && <p className="air-reference air-reference-missing">{t.aqiHidden}</p>}
              {!districtActive && <AirBand value={showReading ? pm25 : null} label={t.bandLabel} />}
              {!districtActive && showReading && (
                <p className="air-who">
                  {vsYesterday === null ? t.vsYesterdayNeutral : t.vsYesterday(vsYesterday)}
                </p>
              )}
              {!districtActive && whoText && <p className="air-who">{whoText}</p>}
              {!districtActive && <Sparkline values={historyValues} current={showReading ? pm25 : null} label={t.sparkLabel} />}
            </>
          )}
          <p id="air-source" className="air-source">
            {districtActive
              ? t.heroDistrictSource(districtName)
              : t.estimate}
            {Number.isFinite(districtActive ? (selectedDistrict?.time ?? NaN) : currentTime) && <><br />{t.timeLabel}{' · '}
              <time dateTime={new Date(districtActive ? selectedDistrict.time : currentTime).toISOString()}>{format.time(districtActive ? selectedDistrict.time : currentTime)}</time>
            </>}
          </p>
        </div>
        <p id="air-status" className="air-update-status" role="status">
          {waiting && <span className="air-spinner" aria-hidden="true" />}{message}
        </p>
        <div className="actions air-actions">
          <button type="button" className="button secondary" id="refresh-air" onClick={refresh}
            aria-disabled={waiting || coolingDown}>{coolingDown ? t.cooldown(cooldown) : failed || expired ? t.retry : t.refresh}</button>
          <button type="button" className="button secondary" onClick={share} aria-disabled={!heroShow}>{t.share}</button>
          <button type="button" className="text-link air-pm-link" onClick={() => dialogRef.current?.showModal()}>{glossary.pmMeaning}</button>
        </div>
        {shareStatus && <p className="air-share-status" role="status">{shareStatus}</p>}
        {devValue !== null && (
          <p className="air-dev-preview" data-synthetic="true">
            <span className="air-pollutant-dot" style={{ background: devCategory ? `var(--aqi-${devCategory})` : 'var(--muted)' }} aria-hidden="true" />
            {t.devPreview(format.number(devValue), devCategory ? t.categories[devCategory] : '—')}
          </p>
        )}
        <dialog className="air-dialog" ref={dialogRef} aria-labelledby="air-pm-dialog-title">
          <h2 id="air-pm-dialog-title">{glossary.pmMeaning}</h2>
          <p>{glossary.pmExplanation}</p>
          <button type="button" className="button secondary" onClick={() => dialogRef.current?.close()}>{t.close}</button>
        </dialog>
      </div>
      <div className="air-hero-left air-hero-intro">
        <p className="eyebrow">{t.eyebrow}</p>
        <h1 id="air-page-title" tabIndex={-1}>{t.title}</h1>
        <p>{t.body}</p>
        <AirHeroAside locale={locale} district={district} onDistrict={selectDistrict}
          profile={profile} onProfile={setProfile} />
      </div>
    </section>
    <AirStage3 locale={locale} active={active} data={data} currentTime={currentTime}
      failed={failed} onRetry={() => load(true, false)} />
    <AirStage4 locale={locale} active={active} district={district} onDistrict={selectDistrict}
      profile={profile} onProfile={setProfile} onDistrictData={setDistrictData} />
    <AirStage5 locale={locale} active={active} highlightCategory={highlightCategory} />
    </>
  );
}

export function Alerts() {
  return (
    <>
      <section className="feature" id="alerts">
              <div>
                <p className="eyebrow" data-t="demo"></p>
                <h2 data-extra="alerts"></h2>
                <p data-extra="alertsBody"></p>
              </div>
              <div className="panel alert-panel">
                <div className="actions" id="alerts-controls" hidden>
                  <button type="button" className="button secondary" id="alerts-current" data-extra="current" aria-pressed="true"></button>
                  <button type="button" className="button secondary" id="alerts-history" data-extra="history" aria-pressed="false"></button>
                </div>
                <div id="alert-filter" hidden>
                  <label htmlFor="alert-district" data-extra="alertDistrict"></label>
                  <select id="alert-district"></select>
                </div>
                <p role="status" id="alerts-status"></p>
                <button type="button" className="button secondary" id="alerts-retry" data-extra="retry" hidden></button>
                <div id="alerts-list"></div>
              </div>
            </section>
    </>
  );
}

export function Doctors() {
  return (
      <section className="panel booking" id="catalog" hidden>
                <h2 id="booking-title" tabIndex="-1" data-t="demoCatalog"></h2>
                <p id="booking-status" role="status"></p>
                <div id="booking-content"></div>
              </section>
  );
}

export function Account({ signedIn, locale }) {
  return (
    <>
      <section className="feature" id="account">
              <div id="register-intro">
                <p className="eyebrow" data-t="demo"></p>
                <p data-t="accountBody"></p>
              </div>
              <form className="panel" id="registration">
                <label htmlFor="name" data-t="name"></label>
                <input id="name" name="name" required minLength="2" maxLength="40" autoComplete="off" />
                <label htmlFor="home" data-t="home"></label>
                <select id="home" name="home" required></select>
                <button className="button primary" data-t="register"></button>
              </form>
              <div className="panel" id="profile" hidden>
                <form className="profile-places" id="places">
                  <label htmlFor="saved-home" data-t="home"></label>
                  <select id="saved-home" required></select>
                  <label htmlFor="saved-work" data-extra="work"></label>
                  <select id="saved-work"></select>
                  <label htmlFor="saved-school" data-extra="school"></label>
                  <select id="saved-school"></select>
                  <button className="button primary" data-extra="savePlaces"></button>
                </form>
                <div className="text-settings">
                  <details className="account-text-settings">
                    <summary>{labels(locale).textSize}</summary>
                    <label htmlFor="text-size" data-extra="textSize"></label>
                    <select id="text-size">
                      {['100', '115', '125', '130', '150', '200'].map(size => <option value={size} key={size}>{size}%</option>)}
                    </select>
                    <p data-extra="textSample"></p>
                  </details>
                </div>
                <div className="actions">
                  <button className="button secondary" id="preferences-button" data-extra="settings" aria-expanded="false" aria-controls="notification-settings"></button>
                  <button className="button secondary" id="logout" data-t="logout"></button>
                </div>
                <form id="notification-settings" hidden>
                  <label className="check-label"><input id="reminders-on" type="checkbox" /><span data-extra="reminders"></span></label>
                  <p data-extra="quiet"></p>
                  <div className="settings-times">
                    <label><span data-extra="from"></span><input id="quiet-start" type="time" required /></label>
                    <label><span data-extra="to"></span><input id="quiet-end" type="time" required /></label>
                  </div>
                  <button className="button primary" id="save-preferences" data-extra="save"></button>
                  <p role="status" id="preferences-status"></p>
                </form>
                {signedIn && !staticDemo && <PrivacyHistory locale={locale} />}
              </div>
              <a className="text-link" href="/account/accessibility">{guideLabels(locale).accessibility}</a>
      </section>
    </>
  );
}

export function Emergency() {
  return (
    <>
      <section className="emergency" id="sos">
              <div><p className="eyebrow">SOS</p><h1 tabIndex={-1} data-t="sosTitle"></h1></div>
              <div>
                <button className="button primary" id="sos-start" data-t="sosStart"></button>
                <button className="button secondary" id="sos-cancel" data-t="cancel" hidden></button>
                <a className="button primary" id="sos-dial" href="tel:112" data-t="dial" hidden></a>
                <p id="sos-status" role="status"></p>
              </div>
            </section>
      <section className="panel sos-training" aria-labelledby="sos-training-title">
        <h2 id="sos-training-title" tabIndex={-1} data-extra="training"></h2>
        <p data-extra="trainingExplanation"></p>
        <div className="actions">
          <button type="button" className="button secondary" id="training-start" data-extra="trainingStart"></button>
          <button type="button" className="button secondary" id="training-cancel" data-t="cancel" hidden></button>
        </div>
        <p id="training-status" role="status"></p>
      </section>
    </>
  );
}

export function Footer({ locale, page }) {
  const t = guideLabels(locale);
  return (
    <footer className="wrap footer">
      <HayotBrand locale={locale} />
      <nav className="footer-links" aria-label={t.help}>
        <a className="text-link" href="/help" aria-current={page === '/help' ? 'page' : undefined}>{t.help}</a>
        <a className="text-link" href="/account/accessibility" aria-current={page === '/account/accessibility' ? 'page' : undefined}>{t.accessibility}</a>
      </nav>
      {/* Учебная маркировка остаётся смонтированной, но скрывается на /air и /air/sources:
          на этих маршрутах нет синтетических данных. */}
      <p data-t="demo" hidden={page === '/air' || page === '/air/sources'}></p>
    </footer>
  );
}
