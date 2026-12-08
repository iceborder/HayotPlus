import React from 'react';
import { overviewCopy } from './home-overview-copy.js';

const tips = {
  ru: {
    today: 'Сегодня для вас', heading: 'Советы на сегодня',
    loading: 'Загружаем данные…', empty: 'Советы временно недоступны',
    outfit: { freezing: 'Термослой и пуховик', cold: 'Пальто, шапка и перчатки', cool: 'Куртка и свитер', mild: 'Лёгкая куртка', warm: 'Лёгкая одежда и вода', hot: 'Головной убор и тень' },
    wind: ['Сильный ветер', 'Закрепите лёгкие предметы на улице и будьте осторожны рядом с деревьями.'],
    rain: ['Возьмите зонт', 'Вероятность осадков сегодня выше 50%. Возьмите зонт.'],
    snow: ['Непромокаемая обувь', 'В прогнозе снег, а вероятность осадков выше 50%. Наденьте непромокаемую обувь.'],
    good: ['Можно заниматься на улице', 'Качество воздуха подходит для обычных занятий на улице.'],
    moderate: ['Чувствительным лучше снизить нагрузку', 'Воздух приемлем для большинства. Людям, чувствительным к загрязнению, стоит выбрать более короткую или лёгкую нагрузку на улице.'],
    sensitive: ['Чувствительным лучше сократить время на улице', 'Детям, пожилым и людям с астмой стоит сократить время на улице. Если в помещении комфортно, держите окна закрытыми, пока снаружи загрязнённый воздух.'],
    severe: ['Перенесите занятия в помещение', 'По возможности избегайте физической нагрузки на улице. Если нужно выйти, используйте плотно прилегающий респиратор N95 или FFP2. В помещении может помочь очиститель воздуха с HEPA-фильтром.'],
    lowest: (day, value) => [`По прогнозу CAMS, минимум PM2.5 за следующие 24 ч — ${day}, `, ` (${value} мкг/м³).`],
    lowestShort: day => `Минимум PM2.5 по прогнозу: ${day}, `,
  },
  'uz-Latn': {
    today: 'Bugun siz uchun', heading: 'Bugungi maslahatlar',
    loading: 'Ma’lumot yuklanmoqda…', empty: 'Maslahatlar vaqtincha mavjud emas',
    outfit: { freezing: 'Termokiyim va qalin kurtka', cold: 'Palto, bosh kiyim va qo‘lqop', cool: 'Kurtka va sviter', mild: 'Yengil kurtka', warm: 'Yengil kiyim va suv', hot: 'Bosh kiyim va soya' },
    wind: ['Kuchli shamol', 'Tashqaridagi yengil buyumlarni mahkamlang va daraxtlar yonida ehtiyot bo‘ling.'],
    rain: ['Soyabon oling', 'Bugun yog‘in ehtimoli 50% dan yuqori. Soyabon oling.'],
    snow: ['Suv o‘tkazmaydigan oyoq kiyim', 'Qor kutilmoqda va yog‘in ehtimoli 50% dan yuqori. Suv o‘tkazmaydigan oyoq kiyim kiying.'],
    good: ['Ochiq havoda mashq qilish mumkin', 'Havo sifati odatdagi ochiq havo mashg‘ulotlari uchun mos.'],
    moderate: ['Sezgir odamlar yengilroq mashq qilsin', 'Havo sifati ko‘pchilik uchun maqbul. Ifloslanishga sezgir odamlar ochiq havoda qisqaroq yoki yengilroq mashq qilishi mumkin.'],
    sensitive: ['Sezgir odamlar tashqarida kamroq vaqt o‘tkazsin', 'Bolalar, keksalar va astmasi bor odamlar tashqarida kamroq vaqt o‘tkazsin. Xonada harorat qulay bo‘lsa, tashqarida havo iflos paytda derazalarni yopiq tuting.'],
    severe: ['Mashg‘ulotni bino ichiga ko‘chiring', 'Imkon bo‘lsa, ochiq havoda jismoniy zo‘riqishdan saqlaning. Chiqish zarur bo‘lsa, yuzga zich yopishadigan N95 yoki FFP2 respiratoridan foydalaning. HEPA filtrli havo tozalagich xonada yordam berishi mumkin.'],
    lowest: (day, value) => [`CAMS prognozida keyingi 24 soatdagi eng past PM2.5: ${day}, `, ` (${value} µg/m³).`],
    lowestShort: day => `Prognozdagi eng past PM2.5: ${day}, `,
  },
  en: {
    today: 'Today for you', heading: 'Today’s tips',
    loading: 'Loading data…', empty: 'Tips are temporarily unavailable',
    outfit: { freezing: 'Thermal layer and down jacket', cold: 'Coat, hat and gloves', cool: 'Jacket and sweater', mild: 'Light jacket', warm: 'Light clothes and water', hot: 'Hat and shade' },
    wind: ['Strong wind', 'Secure loose outdoor items and be careful near trees.'],
    rain: ['Take an umbrella', 'Today’s chance of precipitation is above 50%. Take an umbrella.'],
    snow: ['Wear waterproof shoes', 'Snow is forecast and the chance of precipitation is above 50%. Wear waterproof shoes.'],
    good: ['Good for outdoor activity', 'Air quality is suitable for usual outdoor activities.'],
    moderate: ['Sensitive people can take it easier', 'Air quality is acceptable for most people. People sensitive to pollution can make outdoor activities shorter or less strenuous.'],
    sensitive: ['Sensitive groups can spend less time outside', 'Children, older adults and people with asthma should limit time outside. If your room stays comfortably cool, keep windows closed while outdoor air is polluted.'],
    severe: ['Move outdoor activities inside', 'Avoid strenuous activity outdoors when possible. If you need to go out, use a well-fitting N95 or FFP2 respirator. A HEPA air cleaner can help indoors.'],
    lowest: (day, value) => [`Lowest PM2.5 in the next 24 hours according to CAMS: ${day}, `, ` (${value} µg/m³).`],
    lowestShort: day => `Lowest PM2.5 in the forecast: ${day}, `,
  },
  'uz-Cyrl': {
    today: 'Бугун сиз учун', heading: 'Бугунги маслаҳатлар',
    loading: 'Маълумот юкланмоқда…', empty: 'Маслаҳатлар вақтинча мавжуд эмас',
    outfit: { freezing: 'Термокийим ва қалин куртка', cold: 'Пальто, бош кийим ва қўлқоп', cool: 'Куртка ва свитер', mild: 'Енгил куртка', warm: 'Енгил кийим ва сув', hot: 'Бош кийим ва соя' },
    wind: ['Кучли шамол', 'Ташқаридаги енгил буюмларни маҳкамланг ва дарахтлар ёнида эҳтиёт бўлинг.'],
    rain: ['Соябон олинг', 'Бугун ёғин эҳтимоли 50% дан юқори. Соябон олинг.'],
    snow: ['Сув ўтказмайдиган оёқ кийим', 'Қор кутилмоқда ва ёғин эҳтимоли 50% дан юқори. Сув ўтказмайдиган оёқ кийим кийинг.'],
    good: ['Очиқ ҳавода машқ қилиш мумкин', 'Ҳаво сифати одатдаги очиқ ҳаво машғулотлари учун мос.'],
    moderate: ['Сезгир одамлар енгилроқ машқ қилсин', 'Ҳаво сифати кўпчилик учун мақбул. Ифлосланишга сезгир одамлар очиқ ҳавода қисқароқ ёки енгилроқ машқ қилиши мумкин.'],
    sensitive: ['Сезгир одамлар ташқарида камроқ вақт ўтказсин', 'Болалар, кексалар ва астмаси бор одамлар ташқарида камроқ вақт ўтказсин. Хонада ҳарорат қулай бўлса, ташқарида ҳаво ифлос пайтда деразаларни ёпиқ тутинг.'],
    severe: ['Машғулотни бино ичига кўчиринг', 'Имкон бўлса, очиқ ҳавода жисмоний зўриқишдан сақланинг. Чиқиш зарур бўлса, юзга зич ёпишадиган N95 ёки FFP2 респираторидан фойдаланинг. HEPA фильтрли ҳаво тозалагич хонада ёрдам бериши мумкин.'],
    lowest: (day, value) => [`CAMS прогнозида кейинги 24 соатдаги энг паст PM2.5: ${day}, `, ` (${value} µg/m³).`],
    lowestShort: day => `Прогноздаги энг паст PM2.5: ${day}, `,
  },
};

const icons = {
  tip: 'M12 3v2m0 14v2M3 12h2m14 0h2M6 6l1.5 1.5m9 9L18 18m0-12-1.5 1.5m-9 9L6 18m10-6a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  coat: 'm9 4-4 2-3 6 3 2 2-3v9h10v-9l2 3 3-2-3-6-4-2-3 3-3-3Zm3 3v13',
  umbrella: 'M3 12a9 9 0 1 1 18 0H3Zm9 0v6a3 3 0 0 0 6 0',
  snow: 'M12 3v18M4 7.5l16 9M4 16.5l16-9',
  wind: 'M3 8h13a2.5 2.5 0 1 0-2.5-2.5M2 12h17a2 2 0 1 1-2 2M4 16h8a2.5 2.5 0 1 1-2.5 2.5',
  air: 'M4 9c2-2 4-2 6 0s4 2 6 0 4-2 5-1M4 15c2-2 4-2 6 0s4 2 6 0 4-2 5-1',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-5v5l3 2',
};

function TipIcon({ name }) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={icons[name]} /></svg>;
}

function tipText(item, locale, t, compact) {
  if (item.id === 'outfit') {
    return compact ? t.outfit[item.band] : (overviewCopy[locale] ?? overviewCopy.ru).outfits[item.band];
  }
  if (item.id === 'lowest-pm25') {
    const time = new Intl.DateTimeFormat(locale, { timeZone: 'Asia/Tashkent', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    const range = `${time.format(item.startsAt)}–${time.format(item.endsAt)}`;
    const day = new Intl.DateTimeFormat(locale, { timeZone: 'Asia/Tashkent', day: 'numeric', month: 'short' }).format(item.startsAt);
    const value = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(item.value);
    const [before, after] = compact ? [t.lowestShort(day)] : t.lowest(day, value);
    return <>{before}<span className="daily-tip-time">{range}</span>{after}</>;
  }
  const key = item.id === 'air'
    ? ['good', 'moderate', 'sensitive'].includes(item.category) ? item.category : 'severe'
    : item.id;
  return t[key][compact ? 0 : 1];
}

function TipList({ items, locale, t, compact }) {
  return (
    <ul className={compact ? 'daily-tip-chips' : 'daily-tip-list'}>
      {items.map(item => (
        <li key={item.id} className={compact ? 'daily-tip-chip' : undefined}>
          <TipIcon name={item.icon} /><span>{tipText(item, locale, t, compact)}</span>
        </li>
      ))}
    </ul>
  );
}

export function HeroTips({ items, locale, loading }) {
  const t = tips[locale] ?? tips.ru;
  return (
    <div className="hero-tip">
      <TipIcon name="tip" />
      <div className="hero-tip-content">
        <strong>{t.today}</strong>
        <div role="status">
          {items.length ? <TipList items={items.slice(0, 3)} locale={locale} t={t} compact />
            : <p>{loading ? t.loading : t.empty}</p>}
        </div>
      </div>
    </div>
  );
}

export function DailyTips({ items, locale, loading }) {
  const t = tips[locale] ?? tips.ru;
  return (
    <details className="daily-tips">
      <summary>{t.heading}</summary>
      {items.length ? <TipList items={items} locale={locale} t={t} />
        : <p role="status">{loading ? t.loading : t.empty}</p>}
    </details>
  );
}
