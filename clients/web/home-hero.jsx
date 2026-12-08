import React, { useEffect, useRef, useState } from 'react';
import { pageHref } from './routes.js';
import { HeroTips } from './home-tips.jsx';
import { districts } from './districts.js';

const copy = {
  ru: {
    brand: ['Hayot', 'Plus'], skip: 'К основному содержанию', nav: 'Основная навигация',
    air: 'Воздух', doctors: 'Врачи', weather: 'Погода', account: 'Личный кабинет', sos: 'SOS',
    language: 'Язык интерфейса', a11y: 'Доступность: размер текста и контраст',
    textSize: 'Размер текста', contrast: 'Высокий контраст',
    city: 'Ташкент · Узбекистан', headline: 'Дышите свободнее.',
    intro: 'Узнайте, какой воздух в вашем районе. Найдите врача по специальности и выберите удобное время приёма.',
    checkAir: 'Проверить воздух в моём районе', findDoctor: 'Найти врача',
    trust: ['Почасовые данные', `${districts.length} районов города`, 'Врачи по специальности'],
    caption: 'Западный Тянь-Шань · иллюстрация',
  },
  'uz-Latn': {
    brand: ['Hayot', 'Plus'], skip: 'Asosiy mazmunga o‘tish', nav: 'Asosiy navigatsiya',
    air: 'Havo', doctors: 'Shifokorlar', weather: 'Ob-havo', account: 'Shaxsiy kabinet', sos: 'SOS',
    language: 'Interfeys tili', a11y: 'Maxsus imkoniyatlar: matn o‘lchami va kontrast',
    textSize: 'Matn o‘lchami', contrast: 'Yuqori kontrast',
    city: 'Toshkent · O‘zbekiston', headline: 'Erkin nafas oling.',
    intro: 'Tumaningizdagi havo sifatini bilib oling. Mutaxassisligi bo‘yicha shifokor toping va qulay qabul vaqtini tanlang.',
    checkAir: 'Tumanimdagi havoni tekshirish', findDoctor: 'Shifokor topish',
    trust: ['Soatlik ma’lumotlar', `${districts.length} ta shahar tumani`, 'Mutaxassislik bo‘yicha shifokorlar'],
    caption: 'G‘arbiy Tyanshan · illyustratsiya',
  },
  en: {
    brand: ['Hayot', 'Plus'], skip: 'Skip to main content', nav: 'Main navigation',
    air: 'Air', doctors: 'Doctors', weather: 'Weather', account: 'My account', sos: 'SOS',
    language: 'Interface language', a11y: 'Accessibility: text size and contrast',
    textSize: 'Text size', contrast: 'High contrast',
    city: 'Tashkent · Uzbekistan', headline: 'Breathe easier.',
    intro: 'Check the air quality in your district. Find a doctor by specialty and choose a time that works for you.',
    checkAir: 'Check my district’s air', findDoctor: 'Find a doctor',
    trust: ['Hourly data', `${districts.length} city districts`, 'Doctors by specialty'],
    caption: 'Western Tian Shan · illustration',
  },
  'uz-Cyrl': {
    brand: ['Hayot', 'Plus'], skip: 'Асосий мазмунга ўтиш', nav: 'Асосий навигация',
    air: 'Ҳаво', doctors: 'Шифокорлар', weather: 'Об-ҳаво', account: 'Шахсий кабинет', sos: 'SOS',
    language: 'Интерфейс тили', a11y: 'Махсус имкониятлар: матн ўлчами ва контраст',
    textSize: 'Матн ўлчами', contrast: 'Юқори контраст',
    city: 'Тошкент · Ўзбекистон', headline: 'Эркин нафас олинг.',
    intro: 'Туманингиздаги ҳаво сифатини билиб олинг. Мутахассислиги бўйича шифокор топинг ва қулай қабул вақтини танланг.',
    checkAir: 'Туманимдаги ҳавони текшириш', findDoctor: 'Шифокор топиш',
    trust: ['Соатлик маълумотлар', `${districts.length} та шаҳар тумани`, 'Мутахассислик бўйича шифокорлар'],
    caption: 'Ғарбий Тянь-Шань · иллюстрация',
  },
};

const languages = [['ru', 'RU'], ['uz-Latn', 'UZ'], ['en', 'EN']];
const cyrillicUzbek = ['uz-Cyrl', 'ЎЗ'];
const icons = {
  warning: 'M10.3 4.1 2.8 17a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L13.7 4.1a2 2 0 0 0-3.4 0ZM12 9v4m0 3h.01',
  accessibility: 'M12 5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM4 8l8 2 8-2m-8 2v4m0 0-4 7m4-7 4 7',
  arrow: 'M4 12h15m-5-5 5 5-5 5',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-5v5l3 2',
  pin: 'M19 10c0 5-7 10-7 10s-7-5-7-10a7 7 0 1 1 14 0Zm-7 2a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  doctor: 'M8 4h8v4h4v8h-4v4H8v-4H4V8h4Z',
};

function Icon({ name, className }) {
  return <svg className={className} aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={icons[name]} /></svg>;
}

export function HayotBrand({ locale, current }) {
  const { brand } = copy[locale] ?? copy.ru;
  return <a className="brand" href="/" aria-current={current}>{brand[0]}<span>{brand[1]}</span></a>;
}

export function Header({ page, exactPage, locale, textSize, highContrast, onPreference }) {
  const t = copy[locale] ?? copy.ru;
  const [open, setOpen] = useState(false);
  const menu = useRef(null);
  useEffect(() => {
    const popover = menu.current;
    const syncExpanded = () => setOpen(popover.matches(':popover-open'));
    popover.addEventListener('toggle', syncExpanded);
    return () => popover.removeEventListener('toggle', syncExpanded);
  }, []);
  const current = target => exactPage === target ? 'page' : page === target && exactPage !== '/doctors' ? 'location' : undefined;
  const sizes = ['100', '115', '130'];
  if (!sizes.includes(textSize)) sizes.push(textSize);
  const options = locale === cyrillicUzbek[0] ? [...languages, cyrillicUzbek] : languages;

  return (
    <>
      <a className="skip" href="#main">{t.skip}</a>
      <header className="header wrap">
        <HayotBrand locale={locale} current={current('/')} />
        <nav aria-label={t.nav}>
          <a href="/air" aria-current={current('/air')}>{t.air}</a>
          <a href={pageHref('/doctors')} aria-current={current('/doctors')}>{t.doctors}</a>
          <a href="/#overview-weather">{t.weather}</a>
          <a href="/account" aria-current={current('/account')}>{t.account}</a>
          <a className="header-sos" href="/sos" aria-current={current('/sos')}><Icon name="warning" />{t.sos}</a>
        </nav>
        <div className="preferences">
          <select id="locale" aria-label={t.language} value={locale} onChange={e => onPreference('locale', e.target.value)}>
            {options.map(([code, label]) => <option value={code} lang={code} key={code}>{label}</option>)}
          </select>
          <button type="button" className="accessibility-trigger" aria-label={t.a11y} aria-expanded={open}
            popoverTarget="header-accessibility"><Icon name="accessibility" /></button>
          <span className="accessibility-tooltip" aria-hidden="true">{t.a11y}</span>
          <div className="accessibility-popover" id="header-accessibility" popover="auto" ref={menu}>
            <label>{t.textSize}
              <select value={textSize} onChange={e => onPreference('textSize', e.target.value)}>
                {sizes.map(size => <option value={size} key={size}>{new Intl.NumberFormat(locale, { style: 'percent' }).format(Number(size) / 100)}</option>)}
              </select>
            </label>
            <label className="check-label accessibility-contrast">
              <input type="checkbox" checked={highContrast} onChange={e => onPreference('highContrast', e.target.checked)} />
              {t.contrast}
            </label>
          </div>
        </div>
      </header>
    </>
  );
}

const trustIcons = ['clock', 'pin', 'doctor'];

export function HeroStory({ locale, advice, loading }) {
  const t = copy[locale] ?? copy.ru;
  return (
    <div className="hero-story">
      <p className="eyebrow">{t.city}</p>
      <h1 id="headline" tabIndex={-1}>{t.headline}</h1>
      <p className="intro">{t.intro}</p>
      <div className="actions">
        <a className="button primary" href="/air">{t.checkAir}<Icon name="arrow" className="hero-action-arrow" /></a>
        <a className="button secondary" href={pageHref('/doctors')}>{t.findDoctor}<Icon name="arrow" className="hero-action-arrow" /></a>
      </div>
      <HeroTips items={advice} locale={locale} loading={loading} />
      <ul className="hero-trust">
        {t.trust.map((label, index) => <li key={label}><Icon name={trustIcons[index]} />{label}</li>)}
      </ul>
    </div>
  );
}

export function HeroCaption({ locale }) {
  return <p className="wrap hero-caption">{(copy[locale] ?? copy.ru).caption}</p>;
}
