import React from 'react';
import { guideLabels } from './guide-pages.jsx';
import { HayotBrand, navigationLabels } from './home-hero.jsx';
import { labels } from './updates.js';

const copy = {
  ru: {
    about: 'Погода, качество воздуха и предупреждения для Ташкента.',
    sections: 'Разделы', resources: 'Справка и настройки', privacy: 'Политика конфиденциальности', contact: 'Написать в поддержку',
  },
  'uz-Latn': {
    about: 'Toshkent uchun ob-havo, havo sifati va ogohlantirishlar.',
    sections: 'Bo‘limlar', resources: 'Yordam va sozlamalar', privacy: 'Maxfiylik siyosati', contact: 'Yordam xizmatiga yozish',
  },
  'uz-Cyrl': {
    about: 'Тошкент учун об-ҳаво, ҳаво сифати ва огоҳлантиришлар.',
    sections: 'Бўлимлар', resources: 'Ёрдам ва созламалар', privacy: 'Махфийлик сиёсати', contact: 'Ёрдам хизматига ёзиш',
  },
  en: {
    about: 'Weather, air quality and alerts for Tashkent.',
    sections: 'Explore', resources: 'Help and settings', privacy: 'Privacy policy', contact: 'Email support',
  },
};

const configuredPrivacy = import.meta.env.VITE_HAYOTPLUS_PRIVACY_URL?.trim();
const privacyUrl = configuredPrivacy && URL.canParse(configuredPrivacy) ? new URL(configuredPrivacy) : null;
const supportEmail = import.meta.env.VITE_HAYOTPLUS_SUPPORT_EMAIL?.trim() ?? '';

function FooterLinks({ id, title, links, page }) {
  return <nav className="footer-nav" aria-labelledby={id}>
    <h2 id={id}>{title}</h2>
    <ul className="footer-links">
      {links.map(([href, title]) => <li key={href}>
        <a href={href} aria-current={page === href ? 'page' : undefined}>{title}</a>
      </li>)}
    </ul>
  </nav>;
}

export function Footer({ locale, page }) {
  const t = copy[locale] ?? copy.ru;
  const navigation = navigationLabels(locale);
  const guide = guideLabels(locale);
  const sections = [
    ['/today', navigation.today], ['/#overview-weather', navigation.weather],
    ['/air', navigation.air], ['/alerts', labels(locale).alerts], ['/sos', navigation.sos],
  ];
  const resources = [
    ['/air/sources', guide.sources], ['/help', guide.help],
    ['/accessibility', guide.accessibility], ['/help#guide-browser-data', guide.browserDataTitle],
  ];
  if (privacyUrl?.protocol === 'https:') resources.push([privacyUrl.href, t.privacy]);
  if (/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(supportEmail)) {
    resources.push([`mailto:${supportEmail}`, t.contact]);
  }
  return <footer className="footer">
    <div className="wrap footer-grid">
      <div className="footer-about">
        <HayotBrand locale={locale} current={page === '/' ? 'page' : undefined} />
        <p>{t.about}</p>
      </div>
      <FooterLinks id="footer-sections" title={t.sections} links={sections} page={page} />
      <FooterLinks id="footer-resources" title={t.resources} links={resources} page={page} />
    </div>
  </footer>;
}
