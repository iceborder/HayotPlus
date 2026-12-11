import React, { useEffect, useRef, useState } from 'react';
import { HeroTips } from './home-tips.jsx';
import { districts } from './districts.js';
import { authLabels } from './auth-copy.js';
import { staticDemo } from './session-api.js';

const copy = {
  ru: {
    brand: ['Hayot', 'Plus'], skip: 'К основному содержанию', nav: 'Основная навигация',
    air: 'Воздух', weather: 'Погода', today: 'Сегодня', geomagnetic: 'Магнитные бури', sos: 'SOS',
    language: 'Язык интерфейса', a11y: 'Доступность: размер текста и контраст',
    textSize: 'Размер текста', contrast: 'Высокий контраст',
    city: 'Ташкент · Узбекистан', headline: 'Дышите свободнее.',
    intro: 'Проверьте воздух в своём районе и узнайте, чего ждать от погоды в Ташкенте.',
    checkAir: 'Проверить воздух в моём районе', seeToday: 'Открыть сводку на сегодня',
    trust: ['Почасовые данные', `${districts.length} районов города`],
    caption: 'Западный Тянь-Шань · иллюстрация',
  },
  'uz-Latn': {
    brand: ['Hayot', 'Plus'], skip: 'Asosiy mazmunga o‘tish', nav: 'Asosiy navigatsiya',
    air: 'Havo', weather: 'Ob-havo', today: 'Bugun', geomagnetic: 'Magnit bo‘ronlari', sos: 'SOS',
    language: 'Interfeys tili', a11y: 'Maxsus imkoniyatlar: matn o‘lchami va kontrast',
    textSize: 'Matn o‘lchami', contrast: 'Yuqori kontrast',
    city: 'Toshkent · O‘zbekiston', headline: 'Erkin nafas oling.',
    intro: 'Tumaningizdagi havo sifati va Toshkentdagi ob-havoni tekshiring.',
    checkAir: 'Tumanimdagi havoni tekshirish', seeToday: 'Bugungi ma’lumotni ochish',
    trust: ['Soatlik ma’lumotlar', `${districts.length} ta shahar tumani`],
    caption: 'G‘arbiy Tyanshan · illyustratsiya',
  },
  en: {
    brand: ['Hayot', 'Plus'], skip: 'Skip to main content', nav: 'Main navigation',
    air: 'Air', weather: 'Weather', today: 'Today', geomagnetic: 'Geomagnetic storms', sos: 'SOS',
    language: 'Interface language', a11y: 'Accessibility: text size and contrast',
    textSize: 'Text size', contrast: 'High contrast',
    city: 'Tashkent · Uzbekistan', headline: 'Breathe easier.',
    intro: 'Check the air in your district and see what weather to expect in Tashkent.',
    checkAir: 'Check my district’s air', seeToday: 'See today’s outlook',
    trust: ['Hourly data', `${districts.length} city districts`],
    caption: 'Western Tian Shan · illustration',
  },
  'uz-Cyrl': {
    brand: ['Hayot', 'Plus'], skip: 'Асосий мазмунга ўтиш', nav: 'Асосий навигация',
    air: 'Ҳаво', weather: 'Об-ҳаво', today: 'Бугун', geomagnetic: 'Магнит бўронлари', sos: 'SOS',
    language: 'Интерфейс тили', a11y: 'Махсус имкониятлар: матн ўлчами ва контраст',
    textSize: 'Матн ўлчами', contrast: 'Юқори контраст',
    city: 'Тошкент · Ўзбекистон', headline: 'Эркин нафас олинг.',
    intro: 'Туманингиздаги ҳаво сифати ва Тошкентдаги об-ҳавони текширинг.',
    checkAir: 'Туманимдаги ҳавони текшириш', seeToday: 'Бугунги маълумотни очиш',
    trust: ['Соатлик маълумотлар', `${districts.length} та шаҳар тумани`],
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
};

function Icon({ name, className }) {
  return <svg className={className} aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={icons[name]} /></svg>;
}

export const navigationLabels = locale => copy[locale] ?? copy.ru;

export function HayotBrand({ locale, current }) {
  const { brand } = navigationLabels(locale);
  return <a className="brand" href="/" aria-current={current}>{brand[0]}<span>{brand[1]}</span></a>;
}

export function Header({ page, exactPage, locale, textSize, highContrast, onPreference, signedIn }) {
  const t = navigationLabels(locale);
  const [open, setOpen] = useState(false);
  const menu = useRef(null);
  useEffect(() => {
    const popover = menu.current;
    const syncExpanded = () => setOpen(popover.matches(':popover-open'));
    popover.addEventListener('toggle', syncExpanded);
    return () => popover.removeEventListener('toggle', syncExpanded);
  }, []);
  const current = target => exactPage === target ? 'page' : page === target ? 'location' : undefined;
  const sizes = ['100', '115', '125', '130', '150', '200'];
  const options = locale === cyrillicUzbek[0] ? [...languages, cyrillicUzbek] : languages;

  return (
    <>
      <a className="skip" href="#main">{t.skip}</a>
      <header className="header wrap">
        <HayotBrand locale={locale} current={current('/')} />
        <nav aria-label={t.nav}>
          <a href="/air" aria-current={current('/air')}>{t.air}</a>
          <a href="/">{t.weather}</a>
          <a href="/today" aria-current={current('/today')}>{t.today}</a>
          <a href="/geomagnetic" aria-current={current('/geomagnetic')}>{t.geomagnetic}</a>
          {!staticDemo && <a className="header-login" href="/login" aria-current={current('/login')}>{signedIn ? authLabels(locale).account : authLabels(locale).login}</a>}
          {staticDemo && import.meta.env.VITE_HAYOTPLUS_REGISTRATION_URL && (
            <a className="header-login" href={import.meta.env.VITE_HAYOTPLUS_REGISTRATION_URL}>{authLabels(locale).register}</a>
          )}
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

const trustIcons = ['clock', 'pin'];

export function HeroStory({ locale, advice, loading }) {
  const t = copy[locale] ?? copy.ru;
  return (
    <div className="hero-story">
      <p className="eyebrow">{t.city}</p>
      <h1 id="headline" tabIndex={-1}>{t.headline}</h1>
      <p className="intro">{t.intro}</p>
      <div className="actions">
        <a className="button primary" href="/air">{t.checkAir}<Icon name="arrow" className="hero-action-arrow" /></a>
        <a className="button secondary" href="/today">{t.seeToday}<Icon name="arrow" className="hero-action-arrow" /></a>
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
