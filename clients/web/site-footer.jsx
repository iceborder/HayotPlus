import React from 'react';
import { guideLabels } from './guide-pages.jsx';
import { HayotBrand, navigationLabels } from './home-hero.jsx';
import { labels } from './updates.js';

const copy = {
  ru: {
    about: 'Погода, качество воздуха и предупреждения для Ташкента.',
    sections: 'Разделы', resources: 'Справка и настройки', privacy: 'Политика конфиденциальности', support: 'Поддержка', partnership: 'Сотрудничество',
  },
  'uz-Latn': {
    about: 'Toshkent uchun ob-havo, havo sifati va ogohlantirishlar.',
    sections: 'Bo‘limlar', resources: 'Yordam va sozlamalar', privacy: 'Maxfiylik siyosati', support: 'Qo‘llab-quvvatlash', partnership: 'Hamkorlik',
  },
  'uz-Cyrl': {
    about: 'Тошкент учун об-ҳаво, ҳаво сифати ва огоҳлантиришлар.',
    sections: 'Бўлимлар', resources: 'Ёрдам ва созламалар', privacy: 'Махфийлик сиёсати', support: 'Қўллаб-қувватлаш', partnership: 'Ҳамкорлик',
  },
  en: {
    about: 'Weather, air quality and alerts for Tashkent.',
    sections: 'Explore', resources: 'Help and settings', privacy: 'Privacy policy', support: 'Support', partnership: 'Partnerships',
  },
};

const configuredPrivacy = import.meta.env.VITE_HAYOTPLUS_PRIVACY_URL?.trim();
const privacyUrl = configuredPrivacy && URL.canParse(configuredPrivacy) ? new URL(configuredPrivacy) : null;
const supportTelegram = import.meta.env.VITE_HAYOTPLUS_SUPPORT_TELEGRAM?.trim() ?? 'shokx0O';
const partnershipEmail = import.meta.env.VITE_HAYOTPLUS_PARTNERSHIP_EMAIL?.trim() ?? 'hollton746@gmail.com';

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
    ['/today', navigation.today], ['/', navigation.weather],
    ['/air', navigation.air], ['/geomagnetic', navigation.geomagnetic], ['/alerts', labels(locale).alerts], ['/sos', navigation.sos],
  ];
  const resources = [
    ['/air/sources', guide.sources], ['/help', guide.help],
    ['/accessibility', guide.accessibility], ['/help#guide-browser-data', guide.browserDataTitle],
  ];
  if (privacyUrl?.protocol === 'https:') resources.push([privacyUrl.href, t.privacy]);
  if (/^[a-z0-9_]{5,32}$/i.test(supportTelegram)) {
    resources.push([`https://t.me/${supportTelegram}`, t.support]);
  }
  if (/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(partnershipEmail)) {
    resources.push([`mailto:${partnershipEmail}`, t.partnership]);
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
