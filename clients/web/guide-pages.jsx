import React from 'react';
import { pageHref } from './routes.js';

const copy = {
  en: {
    sources: 'Air data sources', accessibility: 'Language and text size', help: 'Help', air: 'Back to air',
    language: 'Interface language', textSize: 'Text size', preview: 'Text preview',
    preferencesIntro: 'Your settings are saved in this browser and apply to all pages.',
    sourcesIntro: 'The Air page shows a CAMS model estimate for central Tashkent from Open-Meteo.',
    sourceTopics: [
      ['observation', 'Air quality model', 'The CAMS model estimates the concentration of fine particles in the air in micrograms per cubic metre (µg/m³).', 'Open-Meteo Air Quality API'],
      ['freshness', 'Time and freshness', 'The estimate is shown in Tashkent time. It is marked stale from 90 minutes and its value is hidden when it is more than three hours old.'],
      ['weather', 'Weather model', 'The seven-day weather forecast on the home page comes from a model. Values apply to the forecast days shown.'],
    ],
    helpIntro: 'The demo uses a fictional profile. Enter a fictional name. The demo does not send real SMS messages.',
    helpTopics: [
      ['sign-in', 'Sign in', 'Open My account, enter a fictional name and choose a home district for the demo profile.', 'Open My account'],
      ['districts', 'Districts', 'You can change your home, work and school districts in your profile. Save your changes after choosing them.', 'Open profile'],
      ['alerts', 'Warnings', 'Open Warnings in My account and choose History. You can filter the history by district.', 'Open warnings'],
      ['appointments', 'Appointments', 'Rescheduling changes the appointment time. Cancelling releases the selected time slot.', 'Open appointments'],
      ['training', 'SOS training', 'The SOS page has a three-second practice countdown. It makes no call and shares no data.', 'Open SOS'],
    ],
  },
  ru: {
    sources: 'Источники воздуха', accessibility: 'Язык и размер текста', help: 'Справка', air: 'Вернуться к воздуху',
    language: 'Язык интерфейса', textSize: 'Размер текста', preview: 'Пример текста',
    preferencesIntro: 'Настройки сохраняются в этом браузере и действуют на всех страницах.',
    sourcesIntro: 'На странице «Воздух» показана модельная оценка CAMS для центра Ташкента от Open-Meteo.',
    sourceTopics: [
      ['observation', 'Модель качества воздуха', 'Модель CAMS оценивает концентрацию мелких частиц в воздухе в микрограммах на кубический метр (мкг/м³).', 'Open-Meteo Air Quality API'],
      ['freshness', 'Время и свежесть', 'Время оценки указано по Ташкенту. Через 90 минут появляется пометка об устаревании, а когда оценка старше трёх часов, значение скрывается.'],
      ['weather', 'Модель погоды', 'На главной семидневный прогноз погоды рассчитан моделью. Его значения относятся к указанным дням прогноза.'],
    ],
    helpIntro: 'В учебной версии используется вымышленный профиль. Укажите вымышленное имя. Реальные SMS не отправляются.',
    helpTopics: [
      ['sign-in', 'Вход', 'Откройте личный кабинет, введите вымышленное имя и выберите район дома для учебного профиля.', 'Открыть кабинет'],
      ['districts', 'Районы', 'В профиле можно изменить районы дома, работы и учёбы. После выбора сохраните изменения.', 'Открыть профиль'],
      ['alerts', 'Предупреждения', 'В кабинете откройте «Предупреждения» и выберите историю. Её можно отфильтровать по району.', 'Открыть предупреждения'],
      ['appointments', 'Записи на приём', 'В «Моих записях» перенос меняет время приёма. Отмена освобождает выбранное время.', 'Открыть записи'],
      ['training', 'Тренировка SOS', 'На странице SOS найдите «Тренировка SOS». Она показывает трёхсекундный отсчёт без звонка и отправки данных.', 'Открыть страницу SOS'],
    ],
  },
  'uz-Latn': {
    sources: 'Havo ma’lumotlari manbalari', accessibility: 'Til va matn o‘lchami', help: 'Yordam', air: 'Havo sahifasiga qaytish',
    language: 'Interfeys tili', textSize: 'Matn o‘lchami', preview: 'Matn namunasi',
    preferencesIntro: 'Sozlamalar shu brauzerda saqlanadi va barcha sahifalarda amal qiladi.',
    sourcesIntro: '«Havo» sahifasida Toshkent markazi uchun Open-Meteo taqdim etgan CAMS modeli bahosi ko‘rsatiladi.',
    sourceTopics: [
      ['observation', 'Havo sifati modeli', 'CAMS modeli havodagi mayda zarrachalar miqdorini kub metrga mikrogrammda (mkg/m³) baholaydi.', 'Open-Meteo Air Quality API'],
      ['freshness', 'Vaqt va yangilik', 'Baholash vaqti Toshkent vaqti bilan beriladi. 90 daqiqadan so‘ng baho eskirgan deb belgilanadi, uch soatdan oshsa, qiymat yashiriladi.'],
      ['weather', 'Ob-havo modeli', 'Bosh sahifadagi yetti kunlik ob-havo prognozi model yordamida hisoblangan. Qiymatlar prognozda ko‘rsatilgan kunlarga tegishli.'],
    ],
    helpIntro: 'Sinov versiyasida o‘ylab topilgan profil ishlatiladi. O‘ylab topilgan ismni kiriting. Haqiqiy SMS yuborilmaydi.',
    helpTopics: [
      ['sign-in', 'Kirish', 'Shaxsiy kabinetni oching, o‘ylab topilgan ismni kiriting va sinov profili uchun uy tumanini tanlang.', 'Kabinetni ochish'],
      ['districts', 'Tumanlar', 'Profilda uy, ish va o‘qish tumanlarini o‘zgartirish mumkin. Tanlagandan so‘ng o‘zgarishlarni saqlang.', 'Profilni ochish'],
      ['alerts', 'Ogohlantirishlar', 'Kabinetda «Ogohlantirishlar» bo‘limini oching va tarixni tanlang. Tarixni tuman bo‘yicha saralash mumkin.', 'Ogohlantirishlarni ochish'],
      ['appointments', 'Qabulga yozilish', '«Qabullarim» bo‘limida qabul vaqtini o‘zgartirish mumkin. Bekor qilsangiz, tanlangan vaqt bo‘shaydi.', 'Qabullarni ochish'],
      ['training', 'SOS mashqi', 'SOS sahifasida «SOS mashqi» bo‘limini toping. U qo‘ng‘iroqsiz va ma’lumot yubormasdan uch soniyalik sanoqni ko‘rsatadi.', 'SOS sahifasini ochish'],
    ],
  },
  'uz-Cyrl': {
    sources: 'Ҳаво маълумотлари манбалари', accessibility: 'Тил ва матн ўлчами', help: 'Ёрдам', air: 'Ҳаво саҳифасига қайтиш',
    language: 'Интерфейс тили', textSize: 'Матн ўлчами', preview: 'Матн намунаси',
    preferencesIntro: 'Созламалар шу браузерда сақланади ва барча саҳифаларда амал қилади.',
    sourcesIntro: '«Ҳаво» саҳифасида Тошкент маркази учун Open-Meteo тақдим этган CAMS модели баҳоси кўрсатилади.',
    sourceTopics: [
      ['observation', 'Ҳаво сифати модели', 'CAMS модели ҳаводаги майда заррачалар миқдорини куб метрга микрограммда (мкг/м³) баҳолайди.', 'Open-Meteo Air Quality API'],
      ['freshness', 'Вақт ва янгилик', 'Баҳолаш вақти Тошкент вақти билан берилади. 90 дақиқадан сўнг баҳо эскирган деб белгиланади, уч соатдан ошса, қиймат яширилади.'],
      ['weather', 'Об-ҳаво модели', 'Бош саҳифадаги етти кунлик об-ҳаво прогнози модель ёрдамида ҳисобланган. Қийматлар прогнозда кўрсатилган кунларга тегишли.'],
    ],
    helpIntro: 'Синов версиясида ўйлаб топилган профиль ишлатилади. Ўйлаб топилган исмни киритинг. Ҳақиқий SMS юборилмайди.',
    helpTopics: [
      ['sign-in', 'Кириш', 'Шахсий кабинетни очинг, ўйлаб топилган исмни киритинг ва синов профили учун уй туманини танланг.', 'Кабинетни очиш'],
      ['districts', 'Туманлар', 'Профилда уй, иш ва ўқиш туманларини ўзгартириш мумкин. Танлагандан сўнг ўзгаришларни сақланг.', 'Профилни очиш'],
      ['alerts', 'Огоҳлантиришлар', 'Кабинетда «Огоҳлантиришлар» бўлимини очинг ва тарихни танланг. Тарихни туман бўйича саралаш мумкин.', 'Огоҳлантиришларни очиш'],
      ['appointments', 'Қабулга ёзилиш', '«Қабулларим» бўлимида қабул вақтини ўзгартириш мумкин. Бекор қилсангиз, танланган вақт бўшайди.', 'Қабулларни очиш'],
      ['training', 'SOS машқи', 'SOS саҳифасида «SOS машқи» бўлимини топинг. У қўнғироқсиз ва маълумот юбормасдан уч сониялик саноқни кўрсатади.', 'SOS саҳифасини очиш'],
    ],
  },
};

const helpLinks = ['/account', '/account', pageHref('/alerts'), pageHref('/appointments'), '/sos#sos-training-title'];
const sourceLinks = ['https://open-meteo.com/en/docs/air-quality-api'];

export const guideLabels = locale => copy[locale] ?? copy.ru;

function Topics({ items, links = [] }) {
  return <>
    <ul className="guide-index">
      {items.map(([id, title]) => <li key={id}><a className="text-link" href={`#guide-${id}`}>{title}</a></li>)}
    </ul>
    {items.map(([id, title, summary, link], index) => (
      <section className="panel guide-topic" key={id} aria-labelledby={`guide-${id}`}>
        <h2 id={`guide-${id}`} tabIndex={-1}>{title}</h2>
        <p>{summary}</p>
        {link && <a className="text-link" href={links[index]}>{link}</a>}
      </section>
    ))}
  </>;
}

export function GuidePage({ page, locale, textSize }) {
  const t = guideLabels(locale);
  const setPreference = (name, value) => document.dispatchEvent(new CustomEvent('hayot:preference', { detail: { name, value } }));

  if (page === '/air/sources') return <article className="guide" aria-labelledby="guide-title">
    <h1 id="guide-title" tabIndex={-1}>{t.sources}</h1>
    <p>{t.sourcesIntro}</p>
    <Topics items={t.sourceTopics} links={sourceLinks} />
    <a className="text-link" href="/air">{t.air}</a>
  </article>;

  if (page === '/help') return <article className="guide" aria-labelledby="guide-title">
    <h1 id="guide-title" tabIndex={-1}>{t.help}</h1>
    <p>{t.helpIntro}</p>
    <Topics items={t.helpTopics} links={helpLinks} />
    <a className="text-link" href="/account/accessibility">{t.accessibility}</a>
  </article>;

  return <article className="guide" aria-labelledby="guide-title">
    <h1 id="guide-title" tabIndex={-1}>{t.accessibility}</h1>
    <p>{t.preferencesIntro}</p>
    <div className="panel guide-preferences">
      <label>{t.language}
        <select value={locale} onChange={event => setPreference('locale', event.target.value)}>
          <option value="ru" lang="ru">Русский</option>
          <option value="uz-Latn" lang="uz-Latn">O‘zbekcha (lotin)</option>
          <option value="uz-Cyrl" lang="uz-Cyrl">Ўзбекча (кирилл)</option>
          <option value="en" lang="en">English</option>
        </select>
      </label>
      <label>{t.textSize}
        <select value={textSize} onChange={event => setPreference('textSize', event.target.value)}>
          {['100', '115', '125', '130', '150', '200'].map(size => <option value={size} key={size}>{size}%</option>)}
        </select>
      </label>
      <div className="guide-preview"><h2>{t.preview}</h2><p>{t.sourcesIntro}</p></div>
    </div>
    <a className="text-link" href="/help">{t.help}</a>
  </article>;
}
