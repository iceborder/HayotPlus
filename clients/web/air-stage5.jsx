// Air Stage 5 — FAQ, «Источники и методика» and the full-width CTA panel on /air.
// The FAQ is general reference text in 2–3 short phrases per answer: no personal
// advice, no invented rules (AI-G, F-6.2). The existing «Что такое PM2.5?» dialog in
// the hero card keeps its own accessible open/Esc/focus-return behavior.
// The FAQ is general reference text in 2–3 short phrases per answer: no personal
// advice, no invented rules (AI-G, F-6.2). The existing «Что такое PM2.5?» dialog in
// the hero card keeps its own accessible open/Esc/focus-return behavior.
// The notification block does not request browser permission and does not imitate a
// subscription: it links to the working settings of the existing /account?tab=alerts
// tab (approved messages, quiet hours, daily limit). The Sensitive+ highlight fires
// only on the actual non-expired category of the hero's current geography.
import React, { useState } from 'react';
import { pageHref } from './routes.js';

const airStage5Copy = {
  ru: {
    faq: {
      title: 'Частые вопросы о воздухе',
      items: [
        {
          q: 'Что такое PM2.5 и PM10?',
          a: 'PM2.5 — частицы до 2,5 мкм, PM10 — до 10 мкм. Мелкие частицы проникают глубже в дыхательные пути. Значения на странице — модельная оценка CAMS, а не измерение.',
        },
        {
          q: 'Что показывает AQI?',
          a: 'AQI — индекс качества воздуха по порогам US EPA. Здесь он считается по среднему PM2.5 за 24 полных часа. Категория всегда подписывается текстом.',
        },
        {
          q: 'Почему зимой воздух хуже?',
          a: 'Зимой добавляются отопление и транспорт. В холодные безветренные ночи возможны инверсии: примеси задерживаются у земли. Местной статистики на странице нет.',
        },
        {
          q: 'Чем отличаются маски?',
          a: 'Тканевые маски задерживают меньше всего, респираторы классов FFP2, FFP3 и N95 плотнее. Важна плотность прилегания. Выбирайте по инструкции производителя.',
        },
        {
          q: 'Помогают ли фильтры воздуха?',
          a: 'Фильтры класса HEPA улавливают мелкие частицы. Эффективность зависит от класса фильтра, площади комнаты и герметичности. Следуйте инструкции устройства.',
        },
        {
          q: 'Когда проветривать?',
          a: 'Ориентируйтесь на значения PM2.5 на этой странице. Персональное окно проветривания появится только после утверждения правила.',
        },
        {
          q: 'Откуда берутся данные?',
          a: 'Это модель CAMS через Open-Meteo для Ташкента. Время, источник и свежесть подписаны в карточке. Подробнее — в разделе «Источники и методика» ниже.',
        },
      ],
    },
    methods: {
      title: 'Источники и методика',
      source: 'Источник значений — модель CAMS через',
      aqi: 'Справочный AQI — US EPA PM2.5 по среднему за 24 полных часа (D-42).',
      who: 'Ориентиры ВОЗ: 15 µg/m³ за сутки и 5 µg/m³ за год — только сравнение, не совет.',
      intervals: 'Запросы: таймаут 8 секунд, кэш и автообновление 10 минут; районы — один batched запрос с тем же кэшем.',
      boundaries: 'Города — модель в центре города; районы — модель в примерных центрах (approximate, please verify), это не станции.',
      sourcesPage: 'Страница «Источники воздуха» с пояснением происхождения данных',
    },
    cta: {
      doctorTitle: 'Тяжело дышать? Поговорите с врачом',
      doctorBody: 'Врач из проверенного каталога поможет разобраться с симптомами.',
      doctorButton: 'Найти врача',
      notifyTitle: 'Получайте уведомления, когда воздух ухудшается',
      notifyBody: 'Уведомления приходят только из утверждённых сообщений оператора, с тихими часами и лимитом в сутки.',
      notifyButton: 'Настроить оповещения',
      notifyHint: 'Управление — в кабинете, раздел «Предупреждения»: утверждённые сообщения, тихие часы, лимит в сутки.',
    },
  },
  'uz-Latn': {
    faq: {
      title: 'Havo haqida tez-tez beriladigan savollar',
      items: [
        { q: 'PM2.5 va PM10 nima?', a: 'PM2.5 — 2,5 µm gacha zarrachalar, PM10 — 10 µm gacha. Mayda zarrachalar nafas yo‘llariga chuqurroq kiradi. Sahifadagi qiymatlar — CAMS model bahosi, o‘lchov emas.' },
        { q: 'AQI nimani ko‘rsatadi?', a: 'AQI — US EPA chegaralari bo‘yicha havo sifati indeksi. Bu yerda 24 to‘liq soatlik o‘rtacha PM2.5 bo‘yicha hisoblanadi. Toifa har doim matn bilan yoziladi.' },
        { q: 'Qishda havo nega yomon?', a: 'Qishda isitish va transport qo‘shiladi. Sovuq shamolsiz kechalarda inversiya bo‘lishi mumkin: chiqindilar yer yaqinida qoladi. Sahifada mahalliy statistika yo‘q.' },
        { q: 'Niqoblar qanday farq qiladi?', a: 'Mato niqoblar eng kam to‘sadi, FFP2, FFP3 va N95 respiratorlari zichroq. Niqobning yuzga zich joylashishi muhim. Ishlab chiqaruvchi ko‘rsatmasi bo‘yicha tanlang.' },
        { q: 'Havo filtrlari yordamlami?', a: 'HEPA klass filtrlari mayda zarrachalarni ushlaydi. Samaradorlik filtr klassi, xona maydoni va zichlikka bog‘liq. Qurilma ko‘rsatmasiga amal qiling.' },
        { q: 'Qachon ishitish kerak?', a: 'Bu sahifadagi PM2.5 qiymatlariga qarang. Shaxsiy ishitish oynasi faqat qoida tasdiqlangach paydo bo‘ladi.' },
        { q: 'Ma’lumot qayerdan?', a: 'Bu Toshkent uchun Open-Meteo orqali CAMS modeli. Vaqt, manba va yangiligi kartada yozilgan. Batafsil — quyidagi «Manbalar va metodika» bo‘limida.' },
      ],
    },
    methods: {
      title: 'Manbalar va metodika',
      source: 'Qiymatlar manbasi —',
      aqi: 'Ma’lumot AQI — US EPA PM2.5, 24 to‘liq soatlik o‘rtacha bo‘yicha (D-42).',
      who: 'VOZ ko‘rsatkichlari: sutkasiga 15 µg/m³ va yiliga 5 µg/m³ — faqat taqqoslash, tavsiya emas.',
      intervals: 'So‘rovlar: 8 soniyalik taymaut, 10 daqiqalik kesh va avtomatik yangilash; tumanlar — shu kesh bilan bitta batched so‘rov.',
      boundaries: 'Shahar — shahar markazidagi model; tumanlar — taxminiy markazlardagi model (approximate, please verify), bu stansiyalar emas.',
      sourcesPage: 'Ma’lumot kelib chiqishi tushuntirilgan «Havo manbalari» sahifasi',
    },
    cta: {
      doctorTitle: 'Nafas olishingiz qiyinlashyaptimi? Shifokor bilan gaplashib ko‘ring',
      doctorBody: 'Tekshirilgan katalogdagi shifokor belgilarni tushunishga yordam beradi.',
      doctorButton: 'Shifokor topish',
      notifyTitle: 'Havo yomonlashganda xabar oling',
      notifyBody: 'Xabarlar faqat operatorning tasdiqlangan xabarlaridan, tinch soatlar va kunlik chegarasi bilan keladi.',
      notifyButton: 'Ogoxlantirishlarni sozlash',
      notifyHint: 'Boshqaruv — kabinetda, «Ogoxlantirishlar” bo‘limida: tasdiqlangan xabarlar, sokin soatlar, kunlik chegarasi.',
    },
  },
  'uz-Cyrl': {
    faq: {
      title: 'Ҳаво ҳақида тез-тез бериладиган саволлар',
      items: [
        { q: 'PM2.5 ва PM10 нима?', a: 'PM2.5 — 2,5 мкм гача заррачалар, PM10 — 10 мкм гача. Майда заррачалар нафас йўлларига чуқурроқ киради. Саҳифадаги қийматлар — CAMS модель баҳоси, ўлчов эмас.' },
        { q: 'AQI нимани кўрсатади?', a: 'AQI — US EPA чегаралари бўйича ҳаво сифати индекси. Бу ерда 24 тўлиқ соатлик ўртача PM2.5 бўйича ҳисобланади. Тоифа ҳар доим матн билан ёзилади.' },
        { q: 'Қишда ҳаво нега ёмон?', a: 'Қишда ишитиш ва транспорт қўшилади. Совуқ шамолсиз кечаларда инверсия бўлиши мумкин: чиқиндилер ер яқинида қолади. Саҳифада маҳаллий статистика йўқ.' },
        { q: 'Ниқоблар қандай фарқ қилади?', a: 'Матониқоб энг кам тўсади, FFP2, FFP3 ва N95 респираторлари зичроқ. Юқоқга зич жойлашиши муҳим. Ишлаб чиқарувчи кўрсатмаси бўйича танланг.' },
        { q: 'Ҳаво фильтрлари ёрдамларми?', a: 'HEPA класс фильтрлари майда заррачаларни ушлайди. Самародорлик фильтр класси, хона майдони ва зичликка боғлиқ. Қурилма кўрсатмасига амал қилинг.' },
        { q: 'Қачон ишитиш керак?', a: 'Бу саҳифадаги PM2.5 қийматларига қаранг. Шахсий ишитиш ойнаси фақат қоида тасдиқлангач пайдо бўлади.' },
        { q: 'Маълумот қайердан?', a: 'Бу Тошкент учун Open-Meteo орқали CAMS модели. Вақт, манба ва янгилиги карточда ёзилган. Батафсил — қуйидаги «Манбалар ва методика» бўлимида.' },
      ],
    },
    methods: {
      title: 'Манбалар ва методика',
      source: 'Қийматлар манбаси —',
      aqi: 'Маълумот AQI — US EPA PM2.5, 24 тўлиқ соатлик ўртача бўйича (D-42).',
      who: 'ВОЗ кўрсаткичлари: суткасига 15 µg/m³ ва йилга 5 µg/m³ — фақат таққослаш, тавсия эмас.',
      intervals: 'Сўровлар: 8 сониялик таймаут, 10 дақиқлик кеш ва автоматик янгилаш; туманлар — шу кеш билан битта batched сўров.',
      boundaries: 'Шаҳар — шаҳар марказидаги модель; туманлар — тақминий марказлардаги модель (approximate, please verify), бу станциялар эмас.',
      sourcesPage: 'Маълумот келиб чиқиши тушунтирилган «Ҳаво манбалари» саҳифаси',
    },
    cta: {
      doctorTitle: 'Нафас олиш қийинлашдими? Шифокор билан гаплашиб кўринг',
      doctorBody: 'Текширилган каталогдаги шифокор белгиларни тушунишга ёрдам беради.',
      doctorButton: 'Шифокор топиш',
      notifyTitle: 'Ҳаво ёмонлашганда хабар олинг',
      notifyBody: 'Хабарлар фақат операторнинг тасдиқланган хабарларидан, тинч соатлар ва кунлик чегараси билан келади.',
      notifyButton: 'Билдиришномаларни созлаш',
      notifyHint: 'Бошқарув — кабинетда, «Огоҳлантиришлар» бўлимида: тасдиқланган хабарлар, тинч соатлар, кунлик чегараси.',
    },
  },
  en: {
    faq: {
      title: 'Frequent questions about air',
      items: [
        { q: 'What are PM2.5 and PM10?', a: 'PM2.5 are particles up to 2.5 µm, PM10 up to 10 µm. Fine particles penetrate deeper into the airways. Values on this page are a CAMS model estimate, not a measurement.' },
        { q: 'What does the AQI show?', a: 'AQI is an air quality index based on US EPA breakpoints. Here it uses the mean PM2.5 over 24 full hours. The category is always written as text.' },
        { q: 'Why is the air worse in winter?', a: 'Winter adds heating and traffic. Cold windless nights can bring inversions: pollutants stay near the ground. There is no local statistics on this page.' },
        { q: 'How do masks differ?', a: 'Cloth masks filter the least; FFP2, FFP3 and N95 respirators are tighter. A close fit matters. Choose following the manufacturer’s instructions.' },
        { q: 'Do air filters help?', a: 'HEPA-class filters capture fine particles. Effectiveness depends on the filter class, room size and sealing. Follow the device instructions.' },
        { q: 'When to ventilate?', a: 'Watch the PM2.5 values on this page. A personal ventilation window appears only after the rule is approved.' },
        { q: 'Where does the data come from?', a: 'It is the CAMS model via Open-Meteo for Tashkent. Time, source and freshness are written on the card. More in «Sources and methodology» below.' },
      ],
    },
    methods: {
      title: 'Sources and methodology',
      source: 'The source of the values is the CAMS model via',
      aqi: 'Reference AQI — US EPA PM2.5 over the mean of 24 full hours (D-42).',
      who: 'WHO guidelines: 15 µg/m³ per day and 5 µg/m³ per year — a comparison only, not advice.',
      intervals: 'Requests: 8-second timeout, 10-minute cache and auto-refresh; districts — one batched request with the same cache.',
      boundaries: 'The city uses a model at the city center; districts use models at approximate centers (approximate, please verify) — these are not stations.',
      sourcesPage: 'The «Air sources» page explaining where the data comes from',
    },
    cta: {
      doctorTitle: 'Breathing hard? Talk to a doctor',
      doctorBody: 'A doctor from the verified catalog can help you understand the symptoms.',
      doctorButton: 'Find a doctor',
      notifyTitle: 'Get notified when the air gets worse',
      notifyBody: 'Notifications come only from operator-approved messages, with quiet hours and a daily limit.',
      notifyButton: 'Set up notifications',
      notifyHint: 'Managed in the account, «Warnings» section: approved messages, quiet hours, daily limit.',
    },
  },
};

function FaqSection({ t }) {
  // Controlled accordion: the first question starts open and closes as soon as
  // another one opens; every item can also be closed again (native details keep
  // the simple keyboard flow).
  const [openIndex, setOpenIndex] = useState(0);
  return (
    <section className="air-stage5" aria-labelledby="air-faq-title">
      <h2 id="air-faq-title">{t.faq.title}</h2>
      {t.faq.items.map((item, index) => (
        <details key={item.q} className="air-faq-item" open={openIndex === index}
          onToggle={event => { if (event.target.open) setOpenIndex(index); }}>
          <summary onClick={event => { if (openIndex === index) { event.preventDefault(); setOpenIndex(-1); } else setOpenIndex(index); }}>
            {item.q}
          </summary>
          <p>{item.a}</p>
        </details>
      ))}
    </section>
  );
}

function MethodsSection({ t }) {
  return (
    <section className="air-stage5" aria-labelledby="air-methods-title">
      <h2 id="air-methods-title" tabIndex={-1}>{t.methods.title}</h2>
      <ul className="air-methods">
        <li>
          {t.methods.source}{' '}
          <a className="text-link" href="https://open-meteo.com/en/docs/air-quality-api" target="_blank" rel="noreferrer">
            <span className="nowrap">Open-Meteo</span>
          </a>
          {' '}(CAMS).
        </li>
        <li>{t.methods.aqi}</li>
        <li>{t.methods.who}</li>
        <li>{t.methods.intervals}</li>
        <li>{t.methods.boundaries}</li>
        <li><a className="text-link" href="/air/sources">{t.methods.sourcesPage}</a></li>
      </ul>
    </section>
  );
}

const NOTIFY_CATEGORIES = ['sensitive', 'unhealthy', 'very-unhealthy', 'hazardous'];

function CtaPanel({ t, highlightCategory }) {
  // No browser permission prompt and no subscription imitation here: the button is
  // a plain link to the working notification settings of the existing
  // /account?tab=alerts tab. The Sensitive+ highlight reacts to the actual,
  // non-expired category of the hero's current geography (district or city).
  const highlight = Boolean(highlightCategory && NOTIFY_CATEGORIES.includes(highlightCategory));
  return (
    <section className="air-cta-panel" aria-label={t.cta.doctorTitle} data-highlight={highlight ? 'true' : undefined}>
      <div className="air-cta-block">
        <h2>{t.cta.doctorTitle}</h2>
        <p>{t.cta.doctorBody}</p>
        <a className="button primary air-cta" href={pageHref('/doctors')}>{t.cta.doctorButton}</a>
      </div>
      <div className="air-cta-block">
        <h2>{t.cta.notifyTitle}</h2>
        <p>{t.cta.notifyBody}</p>
        <a className="button primary air-cta" href={pageHref('/alerts')}>{t.cta.notifyButton}</a>
        <p className="air-share-status">{t.cta.notifyHint}</p>
      </div>
    </section>
  );
}

export function AirStage5({ locale, active, highlightCategory }) {
  const t = airStage5Copy[locale] ?? airStage5Copy.ru;
  if (!active) return null;
  return (
    <>
      <FaqSection t={t} />
      <MethodsSection t={t} />
      <CtaPanel t={t} highlightCategory={highlightCategory} />
    </>
  );
}
