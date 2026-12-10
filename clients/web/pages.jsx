import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HomeOverview, isEnvironmentReady, useHomeEnvironment } from './home-overview.jsx';
import { HeroCaption, HeroStory } from './home-hero.jsx';
import { DailyTips } from './home-tips.jsx';
import { ForecastCalendar } from './home-forecast.jsx';
import { getDailyAdvice } from './daily-advice.js';
import { HomeShortcuts, useDistrictPreference } from './home-polish.jsx';
import { tashkentModelTime } from './home-environment.js';
import {
  airHistory, airStage1BypassCooldownMs, airStage1CacheMs, getFreshness,
  loadAirStage1, WHO_PM25_DAILY,
} from './air-stage1.js';
import { labels } from './updates.js';
import { AirBand, AirHeroAside, AirTopicCards, Sparkline, percentVsYesterday, useCountUp } from './air-hero.jsx';
import { AirStage3 } from './air-stage3.jsx';
import { AirStage4, useAirDistricts } from './air-stage4.jsx';
import { AirStage5 } from './air-stage5.jsx';
import { districtLabelColumn, districts } from './districts.js';
import { missingAirHours, pm25ToAqi } from './home-conditions.js';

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
    body: 'Модель CAMS оценивает концентрацию мелких частиц для Ташкента и его районов.',
    currentLabel: 'PM2.5 за текущий час',
    hourlyLabel: 'Почасовая оценка PM2.5',
    unit: 'мкг/м³',
    particleHelp: 'мелкие частицы в воздухе размером до 2,5 микрометра, например частицы дыма.',
    concentrationHelp: 'масса этих частиц в одном кубометре воздуха. Один микрограмм (мкг) — миллионная доля грамма.',
    whoGuideline: 'Ориентир ВОЗ за 24 часа',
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
    aqiHidden: 'Среднее и AQI за 24 часа недоступны: в модели есть пропуск.',
    aqiMissing: (missing, hours) => `Среднее и AQI не рассчитаны. Нет данных за ${missing} из 24 часов: ${hours} (время Ташкента).`,
    whoAbove: percent => `На ${percent} выше ориентира`,
    whoBelow: percent => `На ${percent} ниже ориентира`,
    whoEqual: 'На уровне ориентира',
    aqi24Label: 'Справочный AQI за 24 часа',
    vsYesterday: percent => `К тому же часу вчера: ${percent > 0 ? '+' : ''}${percent} %`,
    vsYesterdayNeutral: 'Нет данных за тот же час вчера.',
    bandLabel: 'Шкала PM2.5 по порогам US EPA, 0–325 µg/m³; маркер — текущая оценка',
    sparkLabel: 'PM2.5 за последние 24 часа модели и текущая точка, без прогноза',
    share: 'Поделиться',
    shareText: (value, category) => `Ташкент: PM2.5 ${value} µg/m³${category ? ` · ${category}` : ''} · модельная оценка Open-Meteo (CAMS)`,
    shareDone: 'Сводка скопирована в буфер обмена.',
    shareError: 'Не удалось скопировать ссылку.',
    close: 'Закрыть',
    mean24Label: 'PM2.5 в среднем за 24 часа',
    heroDistrictUnavailable: 'Нет оценки за полные 24 часа.',
    heroDistrictSource: name => `Район «${name}» · модель CAMS для примерного центра района · Open-Meteo`,
    devPreview: (value, category) => `Синтетический предпросмотр (только dev): PM2.5 ${value} µg/m³ · ${category}. Не фактические данные: не влияет на советы, Share и оповещения.`,
    heroShareText: (name, value, category) => `Ташкент, район «${name}»: PM2.5 ${value} µg/m³${category ? ` · ${category}` : ''} · модель в центре района · CAMS (Open-Meteo)`,
    categories: { good: 'Хороший', moderate: 'Умеренный', sensitive: 'Вредно для чувствительных групп', unhealthy: 'Вредный', 'very-unhealthy': 'Очень вредный', hazardous: 'Опасный' },
    aqiExplanation: {
      good: 'Загрязнение низкое, риск для здоровья минимален.',
      moderate: 'Для большинства людей воздух приемлем. У особо чувствительных людей самочувствие может ухудшиться.',
      sensitive: 'Загрязнение может сильнее влиять на детей, пожилых и людей с болезнями сердца или лёгких.',
      unhealthy: 'Самочувствие может ухудшиться даже у здоровых людей, а у чувствительных — сильнее.',
      'very-unhealthy': 'Риск ухудшения самочувствия заметно выше для всех.',
      hazardous: 'Загрязнение очень сильное. Риск для здоровья высок у всех.',
    },
  },
  'uz-Latn': {
    eyebrow: 'Havo',
    title: 'Bugun havo qanday?',
    body: 'CAMS modeli Toshkent va uning tumanlarida mayda zarrachalar miqdorini baholaydi.',
    currentLabel: 'Joriy soatdagi PM2.5',
    hourlyLabel: 'PM2.5 ning soatlik bahosi',
    unit: 'µg/m³',
    particleHelp: 'havodagi o‘lchami 2,5 mikrometrgacha bo‘lgan mayda zarrachalar, masalan, tutun zarrachalari.',
    concentrationHelp: 'bir kub metr havodagi shu zarrachalarning massasi. Bir mikrogramm (µg) — grammning milliondan bir qismi.',
    whoGuideline: 'JSSTning 24 soatlik tavsiya qiymati',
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
    aqiHidden: '24 soatlik o‘rtacha va AQI mavjud emas: modelda ma’lumot yetishmaydi.',
    aqiMissing: (missing, hours) => `O‘rtacha qiymat va AQI hisoblanmadi. 24 soatdan ${missing} tasi uchun ma’lumot yo‘q: ${hours} (Toshkent vaqti).`,
    whoAbove: percent => `Tavsiya qiymatidan ${percent} yuqori`,
    whoBelow: percent => `Tavsiya qiymatidan ${percent} past`,
    whoEqual: 'Tavsiya qiymati darajasida',
    aqi24Label: '24 soatlik ma’lumot AQI',
    vsYesterday: percent => `Kechagi shu soatga nisbatan: ${percent > 0 ? '+' : ''}${percent} %`,
    vsYesterdayNeutral: 'Kechagi shu soat ma’lumoti yo‘q.',
    bandLabel: 'US EPA chegara nuqtalari bo‘yicha PM2.5 shkalasi, 0–325 µg/m³; belgi — joriy baho',
    sparkLabel: 'Modelning oxirgi 24 soatlik PM2.5 va joriy nuqta, prognozsiz',
    share: 'Ulashish',
    shareText: (value, category) => `Toshkent: PM2.5 ${value} µg/m³${category ? ` · ${category}` : ''} · Open-Meteo model bahosi (CAMS)`,
    shareDone: 'Xulosa buferga nusxalendi.',
    shareError: 'Havolani nusxalash amalga oshmadi.',
    close: 'Yopish',
    mean24Label: 'PM2.5 · 24 soatlik o‘rtacha',
    heroDistrictUnavailable: 'To‘liq 24 soat uchun baho yo‘q.',
    heroDistrictSource: name => `«${name}» tumani · taxminiy tuman markazi uchun CAMS modeli · Open-Meteo`,
    devPreview: (value, category) => `Sintetik ko‘rish (faqat dev): PM2.5 ${value} µg/m³ · ${category}. Haqiqiy ma’lumot emas: tavsiyalar, Share va bildirishnomalarga ta’sir qilmaydi.`,
    heroShareText: (name, value, category) => `Toshkent, «${name}» tumani: PM2.5 ${value} µg/m³${category ? ` · ${category}` : ''} · tuman markazidagi model · CAMS (Open-Meteo)`,
    categories: { good: 'Yaxshi', moderate: 'O‘rtacha', sensitive: 'Sezgir guruhlar uchun zararli', unhealthy: 'Zararli', 'very-unhealthy': 'Juda zararli', hazardous: 'Xavfli' },
    aqiExplanation: {
      good: 'Havo kam ifloslangan, sog‘liq uchun xavf juda past.',
      moderate: 'Havo ko‘pchilik uchun qoniqarli. O‘ta sezgir odamlar o‘zini yomonroq his qilishi mumkin.',
      sensitive: 'Iflos havo bolalar, keksalar va yurak yoki o‘pka kasalligi bor odamlarga ko‘proq ta’sir qilishi mumkin.',
      unhealthy: 'Hatto sog‘lom odamlar ham o‘zini yomonroq his qilishi mumkin. Sezgir odamlarda ta’sir kuchliroq bo‘lishi mumkin.',
      'very-unhealthy': 'Hamma uchun o‘zini yomon his qilish xavfi ancha yuqori.',
      hazardous: 'Havo juda kuchli ifloslangan. Hamma uchun sog‘liq xavfi yuqori.',
    },
  },
  'uz-Cyrl': {
    eyebrow: 'Ҳаво',
    title: 'Бугун ҳаво қандай?',
    body: 'CAMS модели Тошкент ва унинг туманларида майда заррачалар миқдорини баҳолайди.',
    currentLabel: 'Жорий соатдаги PM2.5',
    hourlyLabel: 'PM2.5 нинг соатлик баҳоси',
    unit: 'µg/m³',
    particleHelp: 'ҳаводаги ўлчами 2,5 микрометргача бўлган майда заррачалар, масалан, тутун заррачалари.',
    concentrationHelp: 'бир куб метр ҳаводаги шу заррачаларнинг массаси. Бир микрограмм (µg) — граммнинг миллиондан бир қисми.',
    whoGuideline: 'ЖССТнинг 24 соатлик тавсия қиймати',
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
    aqiHidden: '24 соатлик ўртача ва AQI мавжуд эмас: модельда маълумот етишмайди.',
    aqiMissing: (missing, hours) => `Ўртача қиймат ва AQI ҳисобланмади. 24 соатдан ${missing} таси учун маълумот йўқ: ${hours} (Тошкент вақти).`,
    whoAbove: percent => `Тавсия қийматидан ${percent} юқори`,
    whoBelow: percent => `Тавсия қийматидан ${percent} паст`,
    whoEqual: 'Тавсия қиймати даражасида',
    aqi24Label: '24 соатлик маълумот AQI',
    vsYesterday: percent => `Кечаги шу соатга нисбатан: ${percent > 0 ? '+' : ''}${percent} %`,
    vsYesterdayNeutral: 'Кечаги шу соат маълумоти йўқ.',
    bandLabel: 'US EPA чегара нуқталари бўйича PM2.5 шкаласи, 0–325 µg/m³; белги — жорий баҳо',
    sparkLabel: 'Моделнинг охирги 24 соатлик PM2.5 ва жорий нуқта, прогнозсиз',
    share: 'Улашиш',
    shareText: (value, category) => `Тошкент: PM2.5 ${value} µg/m³${category ? ` · ${category}` : ''} · Open-Meteo модель баҳоси (CAMS)`,
    shareDone: 'Хулоса буферга нусхаланди.',
    shareError: 'Ҳаволани нусхалаш амалга ошмади.',
    close: 'Ёпиш',
    mean24Label: 'PM2.5 · 24 соатлик ўртача',
    heroDistrictUnavailable: 'Тўлиқ 24 соат учун баҳо йўқ.',
    heroDistrictSource: name => `«${name}» тумани · тақминий туман маркази учун CAMS модели · Open-Meteo`,
    devPreview: (value, category) => `Синтетик кўриш (фақат dev): PM2.5 ${value} µg/m³ · ${category}. Ҳақиқий маълумот эмас: тавсиялар, Share ва билдиришномаларга таъсир қилмайди.`,
    heroShareText: (name, value, category) => `Тошкент, «${name}» тумани: PM2.5 ${value} µg/m³${category ? ` · ${category}` : ''} · туман марказидаги модель · CAMS (Open-Meteo)`,
    categories: { good: 'Яхши', moderate: 'Ўртача', sensitive: 'Сезгир гуруҳлар учун зарарли', unhealthy: 'Зарарли', 'very-unhealthy': 'Жуда зарарли', hazardous: 'Хавфли' },
    aqiExplanation: {
      good: 'Ҳаво кам ифлосланган, соғлиқ учун хавф жуда паст.',
      moderate: 'Ҳаво кўпчилик учун қониқарли. Ўта сезгир одамлар ўзини ёмонроқ ҳис қилиши мумкин.',
      sensitive: 'Ифлос ҳаво болалар, кексалар ва юрак ёки ўпка касаллиги бор одамларга кўпроқ таъсир қилиши мумкин.',
      unhealthy: 'Ҳатто соғлом одамлар ҳам ўзини ёмонроқ ҳис қилиши мумкин. Сезгир одамларда таъсир кучлироқ бўлиши мумкин.',
      'very-unhealthy': 'Ҳамма учун ўзини ёмон ҳис қилиш хавфи анча юқори.',
      hazardous: 'Ҳаво жуда кучли ифлосланган. Ҳамма учун соғлиқ хавфи юқори.',
    },
  },
  en: {
    eyebrow: 'Air',
    title: 'What’s in the air today?',
    body: 'The CAMS model estimates fine particle concentrations for Tashkent and its districts.',
    currentLabel: 'PM2.5 for the current hour',
    hourlyLabel: 'Hourly PM2.5 estimate',
    unit: 'µg/m³',
    particleHelp: 'fine airborne particles up to 2.5 micrometres across, such as particles from smoke.',
    concentrationHelp: 'the mass of these particles in one cubic metre of air. One microgram (µg) is one millionth of a gram.',
    whoGuideline: 'WHO 24-hour guideline',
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
    aqiHidden: 'The 24-hour average and AQI are unavailable because the model has a gap.',
    aqiMissing: (missing, hours) => `The average and AQI are unavailable. Data is missing for ${missing} of 24 hours: ${hours} (Tashkent time).`,
    whoAbove: percent => `${percent} above the guideline`,
    whoBelow: percent => `${percent} below the guideline`,
    whoEqual: 'At the guideline',
    aqi24Label: '24-hour reference AQI',
    vsYesterday: percent => `Same hour yesterday: ${percent > 0 ? '+' : ''}${percent}%`,
    vsYesterdayNeutral: 'No data for the same hour yesterday.',
    bandLabel: 'PM2.5 scale on US EPA breakpoints, 0–325 µg/m³; the marker is the current estimate',
    sparkLabel: 'PM2.5 of the model’s last 24 hours and the current point, no forecast',
    share: 'Share',
    shareText: (value, category) => `Tashkent: PM2.5 ${value} µg/m³${category ? ` · ${category}` : ''} · Open-Meteo model estimate (CAMS)`,
    shareDone: 'The summary is copied to the clipboard.',
    shareError: 'The link could not be copied.',
    close: 'Close',
    mean24Label: 'PM2.5 · 24-hour average',
    heroDistrictUnavailable: 'No estimate for a full 24 hours.',
    heroDistrictSource: name => `${name} district · CAMS model for the approximate district center · Open-Meteo`,
    devPreview: (value, category) => `Synthetic preview (dev only): PM2.5 ${value} µg/m³ · ${category}. Not actual data: it does not affect advice, Share or notifications.`,
    heroShareText: (name, value, category) => `Tashkent, ${name} district: PM2.5 ${value} µg/m³${category ? ` · ${category}` : ''} · model at the district center · CAMS (Open-Meteo)`,
    categories: { good: 'Good', moderate: 'Moderate', sensitive: 'Unhealthy for sensitive groups', unhealthy: 'Unhealthy', 'very-unhealthy': 'Very unhealthy', hazardous: 'Hazardous' },
    aqiExplanation: {
      good: 'Pollution is low and poses very little risk to health.',
      moderate: 'The air is fine for most people. People who are especially sensitive may feel worse.',
      sensitive: 'Pollution can affect children, older adults, and people with heart or lung disease more strongly.',
      unhealthy: 'Even healthy people may feel worse. The effects can be stronger for people who are sensitive to pollution.',
      'very-unhealthy': 'Everyone faces a much higher chance of feeling unwell.',
      hazardous: 'Pollution is extremely high and poses a high risk to everyone’s health.',
    },
  },
};

function airFormat(locale) {
  const relativeTime = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  return {
    time: new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tashkent' }).format,
    number: new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format,
    percent: new Intl.NumberFormat(locale, { style: 'percent' }).format,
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
  const historyValues = history?.values ?? null;
  // Air Stage 4: shared district/profile state. With a district selected the hero
  // shows that district's own center-model estimate or an explicit unavailable
  // state — city-wide values are never assigned to it (D-45).
  const [district, selectDistrict] = useDistrictPreference();
  const [profile, setProfile] = useState('all');
  const districtQuery = useAirDistricts(active);
  const districtData = districtQuery.result;
  const districtActive = Boolean(district);
  const selectedDistrict = districtActive ? (districtData?.districts ?? []).find(row => row.id === district) ?? null : null;
  const districtReady = Boolean(selectedDistrict?.ok);
  const heroPm25 = districtActive ? (districtReady ? selectedDistrict.mean24 : null) : pm25;
  // The district hero uses strictly its own freshness, gaps and source: a null mean
  // never becomes zero, and a figure older than three hours is hidden (AC-07).
  const displayTime = districtActive ? (selectedDistrict?.time ?? NaN) : currentTime;
  const displayFreshness = districtActive ? getFreshness(displayTime, now) : freshness;
  const missing = ['fresh', 'aging'].includes(displayFreshness.state)
    ? (districtActive ? selectedDistrict?.missingHours ?? [] : history && !aqi ? missingAirHours(history.values, currentTime) : [])
    : [];
  const heroShow = districtActive
    ? districtReady && displayFreshness.state !== 'expired' && displayFreshness.state !== 'unknown'
    : showReading;
  const heroAge = displayFreshness.ageMinutes === null ? '' : displayFreshness.ageMinutes < 120
    ? format.relative(-displayFreshness.ageMinutes, 'minute')
    : format.relative(-Math.floor(displayFreshness.ageMinutes / 60), 'hour');
  const districtName = districtActive ? districts.find(d => d[0] === district)?.[districtLabelColumn(locale)] ?? district : null;
  const heroSource = districtActive ? t.heroDistrictSource(districtName) : t.estimate;
  const timeText = Number.isFinite(displayTime) ? format.time(displayTime) : null;
  const displayAqi = districtActive
    ? (heroShow && selectedDistrict.index !== null ? { index: selectedDistrict.index, category: selectedDistrict.category } : null)
    : aqi;
  const mean24 = districtActive ? (heroShow ? heroPm25 : null) : history?.average ?? null;
  // Match the comparison to the precision shown on the card.
  const whoDifference = mean24 === null ? 0 : Math.round(mean24 * 10) / 10 - WHO_PM25_DAILY;
  const whoPercent = format.percent(Math.abs(whoDifference) / WHO_PM25_DAILY);
  const readingLabel = districtActive ? t.mean24Label
    : displayFreshness.state === 'fresh' ? t.currentLabel : t.hourlyLabel;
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
  const heroWaiting = districtActive ? districtQuery.status === 'loading' : waiting;
  const heroFailed = districtActive ? districtQuery.status === 'error' : failed;
  const heroExpired = displayFreshness.state === 'expired';
  const heroCoolingDown = !districtActive && coolingDown;
  const message = heroWaiting ? t.loading : heroFailed ? t.failed : heroExpired ? t.expired
    : !districtActive && manualSuccess && coolingDown ? t.updated : '';
  const animated = useCountUp(heroShow ? heroPm25 : NaN);
  const vsYesterday = showReading && data ? percentVsYesterday(data.hourly, currentTime, pm25) : null;
  const topicsFresh = ['fresh', 'aging'].includes(displayFreshness.state);
  const topicCurrent = topicsFresh ? (districtActive ? selectedDistrict?.value ?? null : showReading ? pm25 : null) : null;
  const topicChange = topicsFresh ? (districtActive ? selectedDistrict?.change ?? null : vsYesterday) : null;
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
      <div className="air-hero-right panel air-panel air-hero-card" aria-busy={heroWaiting}>
        <div className="air-data">
          {heroWaiting && !(districtActive ? districtData : data) ? <AirSkeleton /> : (
            <>
              <p className="air-marker">
                <span className={`air-freshness ${chipClass}`} data-air-freshness={displayFreshness.state}>{chipText}</span>
              </p>
              <div className="air-reading">
                <p className="air-reading-label">{readingLabel}</p>
                <p className="reading" id="reading">
                  {heroShow ? <>
                    <span className="visually-hidden">{format.number(heroPm25)} {t.unit}</span>
                    <span aria-hidden="true">{format.number(animated)} <small>{t.unit}</small></span>
                  </> : districtActive && selectedDistrict && !districtReady ? t.heroDistrictUnavailable : t.noData}
                </p>
                {heroShow && <>
                  <p className="air-reference"><strong>PM2.5</strong> — {t.particleHelp}</p>
                  <p className="air-reference"><strong>{t.unit}</strong> — {t.concentrationHelp}</p>
                </>}
              </div>
              {!districtActive && <AirBand value={showReading ? pm25 : null} label={t.bandLabel} />}
              {!districtActive && showReading && (
                <p className="air-reference">
                  {vsYesterday === null ? t.vsYesterdayNeutral : t.vsYesterday(vsYesterday)}
                </p>
              )}
              {mean24 !== null && (
                <div className="air-daily-summary">
                  {!districtActive && <p>{t.mean24Label}{' · '}<strong>{format.number(mean24)} {t.unit}</strong></p>}
                  <p className="air-reference">
                    {t.whoGuideline}{' · '}<strong>{format.number(WHO_PM25_DAILY)} {t.unit}</strong>
                    {' · '}{whoDifference > 0 ? t.whoAbove(whoPercent) : whoDifference < 0 ? t.whoBelow(whoPercent) : t.whoEqual}
                  </p>
                  {displayAqi && <>
                    <p className="air-aqi-line">
                      <span className="air-aqi-detail">
                        <span>{t.aqi24Label}</span>
                        <strong>{t.categories[displayAqi.category]}</strong>
                      </span>
                      <span className="air-aqi-chip" data-aqi={displayAqi.category}
                        style={{ color: `var(--aqi-${displayAqi.category})`, borderColor: `var(--aqi-${displayAqi.category})` }}>{format.number(displayAqi.index)}</span>
                    </p>
                    <p className="air-reference air-aqi-explanation">{t.aqiExplanation[displayAqi.category]}</p>
                  </>}
                </div>
              )}
              {!districtActive && !aqi && history && missing.length === 0 && <p className="air-reference air-reference-missing">{t.aqiHidden}</p>}
              {missing.length > 0 && (
                <p className="air-reference air-reference-missing">
                  {t.aqiMissing(format.number(missing.length), missing.map(format.time).join('; '))}
                </p>
              )}
              {!districtActive && <Sparkline values={historyValues} current={showReading ? pm25 : null} label={t.sparkLabel} />}
            </>
          )}
          <p id="air-source" className="air-source">
            {heroSource}
            {timeText && <><br />{t.timeLabel}{' · '}
              <time dateTime={new Date(displayTime).toISOString()}>{timeText}</time>
            </>}
          </p>
        </div>
        <p id="air-status" className="air-update-status" role="status">
          {heroWaiting && <span className="air-spinner" aria-hidden="true" />}{message}
        </p>
        <div className="actions air-actions">
          <button type="button" className="button secondary" id="refresh-air" onClick={districtActive ? districtQuery.refresh : refresh}
            aria-disabled={heroWaiting || heroCoolingDown}>{heroCoolingDown ? t.cooldown(cooldown) : heroFailed || heroExpired ? t.retry : t.refresh}</button>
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
    <AirTopicCards locale={locale} scope={districtActive ? heroSource : null}
      time={timeText ? `${t.timeLabel} · ${timeText}` : null}
      current={topicCurrent} change={topicChange} aqi={topicsFresh ? displayAqi?.index ?? null : null}
      category={displayAqi ? t.categories[displayAqi.category] : null} />
    <AirStage3 locale={locale} active={active} data={data} currentTime={currentTime}
      status={status} freshness={freshness.state} onRetry={districtActive ? () => load(true) : undefined} />
    <AirStage4 locale={locale} district={district} onDistrict={selectDistrict}
      result={districtData} status={districtQuery.status} now={now} onRetry={districtQuery.refresh} />
    <AirStage5 locale={locale} active={active} highlightCategory={highlightCategory} />
    </>
  );
}

export function Alerts({ locale, signedIn }) {
  return (
    <>
      <section className="feature" id="alerts">
              <div>
                <h1 tabIndex={-1}>{labels(locale).alerts}</h1>
                {!signedIn && <p>{labels(locale).sessionRequired}</p>}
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

export function Emergency() {
  return (
    <>
      <section className="emergency" id="sos">
              <div><p className="eyebrow">SOS</p><h1 tabIndex={-1} data-t="sosTitle"></h1></div>
              <div>
                <p className="sos-intro" data-t="sosIntro"></p>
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
