import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Account, Air, Alerts, Doctors, Emergency, Footer, Home } from './pages.jsx';
import { Header } from './home-hero.jsx';
import { GuidePage } from './guide-pages.jsx';
import { NotFound } from './not-found.jsx';
import { guideRoutes, pageFromUrl, pageHref, routes } from './routes.js';
import '@fontsource-variable/manrope';
import '@fontsource-variable/inter';
import './style.css';
import './air-guide.css';
import './sos-notfound-profile.css';
import './visual-pack-3.css';
import './home-stage-2.css';
import './home-overview-grid.css';
import './home-tips.css';
import './home-forecast.css';
import './home-shortcuts.css';
import './home-polish.css';
import './home-accessibility.css';

const oldLinks = {
  '#air': '/air', '#alerts': '/alerts', '#care': '/doctors', '#account': '/account', '#sos': '/sos',
};
const bootErrors = {
  ru: 'Не удалось загрузить интерфейс.',
  'uz-Latn': 'Sahifa yuklanmadi.',
  'uz-Cyrl': 'Саҳифа юкланмади.',
  en: 'The interface could not load.',
};

function setPreference(name, value) {
  document.dispatchEvent(new CustomEvent('hayot:preference', { detail: { name, value } }));
}

// An unknown address is kept as the page value so the application renders ФВ-008
// instead of silently opening the main page under the wrong address.
function initialPage() {
  const path = pageFromUrl(location);
  const oldPath = path === '/' && oldLinks[location.hash];
  if (oldPath) {
    history.replaceState(null, '', pageHref(oldPath));
    return oldPath;
  }
  if (routes.includes(path)) {
    const canonical = pageHref(path);
    if (canonical !== location.pathname + location.search) history.replaceState(null, '', canonical + location.hash);
  }
  return path;
}

function focusRouteAnchor() {
  const anchor = document.getElementById(location.hash.slice(1));
  if (!anchor?.matches('[id^="guide-"], #sos-training-title, #overview-weather, #air-methods-title') || anchor.closest('[hidden]')) return false;
  anchor.focus({ preventScroll: true });
  anchor.scrollIntoView({ behavior: 'instant' });
  return true;
}

function App() {
  const [page, setPage] = useState(initialPage);
  const [locale, setLocale] = useState('ru');
  const [textSize, setTextSize] = useState('100');
  const [highContrast, setHighContrast] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const main = useRef(null);
  const first = useRef(true);
  const known = routes.includes(page);

  useEffect(() => {
    const handleClick = event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest('a');
      if (!link || link.target || link.hasAttribute('download')) return;
      const url = new URL(link.href);
      const next = pageFromUrl(url);
      const weatherAnchor = next === '/' && url.hash === '#overview-weather';
      // Links to unknown addresses are left to the browser, which answers with the 404 page.
      if (url.origin !== location.origin || (url.hash && !weatherAnchor) || !routes.includes(next)) return;
      event.preventDefault();
      const href = pageHref(next) + url.hash;
      if (href === location.pathname + location.search + location.hash) {
        if (weatherAnchor) focusRouteAnchor();
        return;
      }
      const samePage = next === pageFromUrl(location);
      history.pushState(null, '', href);
      if (samePage) {
        if (!focusRouteAnchor()) {
          main.current.querySelector(':scope > div:not([hidden]) h1')?.focus({ preventScroll: true });
          window.scrollTo({ top: 0, behavior: 'instant' });
        }
      }
      setPage(next);
    };
    const handleBack = () => setPage(initialPage());
    document.addEventListener('click', handleClick);
    window.addEventListener('popstate', handleBack);
    return () => {
      document.removeEventListener('click', handleClick);
      window.removeEventListener('popstate', handleBack);
    };
  }, []);

  // ФВ-006: after a route change the focus moves to the heading of the new page.
  useLayoutEffect(() => {
    const topic = focusRouteAnchor();
    if (first.current) {
      first.current = false;
      return;
    }
    if (!topic) {
      const heading = main.current.querySelector(':scope > div:not([hidden]) h1');
      (heading ?? main.current).focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    document.dispatchEvent(new CustomEvent('hayot:navigation', { detail: page }));
  }, [page]);

  // These headings are localized during React render, so update the title afterward.
  useEffect(() => {
    if (known && page !== '/air' && !guideRoutes.includes(page)) return;
    const heading = main.current.querySelector(':scope > div:not([hidden]) h1');
    if (heading?.textContent) document.title = `${heading.textContent} · HayotPlus`;
  }, [page, locale, known]);

  // Stage 6: keep <html lang> in sync with the active locale for screen readers.
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    const changeLanguage = event => setLocale(event.detail);
    const changeTextSize = event => setTextSize(event.detail);
    const changeContrast = event => setHighContrast(event.detail);
    const changeSession = event => setSignedIn(event.detail);
    document.addEventListener('hayot:locale', changeLanguage);
    document.addEventListener('hayot:text-size', changeTextSize);
    document.addEventListener('hayot:high-contrast', changeContrast);
    document.addEventListener('hayot:session', changeSession);
    import('./app.js').catch(error => {
      console.error(error);
      document.getElementById('boot-error').hidden = false;
    });
    return () => {
      document.removeEventListener('hayot:locale', changeLanguage);
      document.removeEventListener('hayot:text-size', changeTextSize);
      document.removeEventListener('hayot:high-contrast', changeContrast);
      document.removeEventListener('hayot:session', changeSession);
    };
  }, []);

  // Mounted panels keep form fields and in-flight booking actions through navigation.
  const booking = page === '/doctors' || page === '/appointments';
  const cabinet = booking || page === '/alerts' || page === '/account';
  const section = cabinet || page === '/account/accessibility' ? '/account' : page === '/air/sources' ? '/air' : page;
  return (
    <>
      <Header page={section} exactPage={page} locale={locale} textSize={textSize} highContrast={highContrast} onPreference={setPreference} />
      <p id="boot-error" role="alert" className="wrap" hidden>{bootErrors[locale] ?? bootErrors.ru}</p>
      <main id="main" tabIndex={-1} ref={main}>
        <div className="route-home" hidden={page !== '/'}><Home locale={locale} active={page === '/'} /></div>
        <div className="route-page wrap content" hidden={page !== '/air'}><Air locale={locale} active={page === '/air'} /></div>
        <div className="route-page wrap content" hidden={!cabinet}>
          <h1 className="cabinet-title" tabIndex={-1} data-t="account"></h1>
          <nav className="cabinet-nav" aria-label="HayotPlus" hidden={!signedIn}>
            <a href="/account" aria-current={page === '/account' ? 'page' : undefined} data-t="account"></a>
            <a href={pageHref('/doctors')} aria-current={page === '/doctors' ? 'page' : undefined} data-t="care"></a>
            <a href={pageHref('/appointments')} aria-current={page === '/appointments' ? 'page' : undefined} data-extra="visits"></a>
            <a href={pageHref('/alerts')} aria-current={page === '/alerts' ? 'page' : undefined} data-extra="alerts"></a>
          </nav>
          <p id="account-status" role="status"></p>
          <div hidden={signedIn && page !== '/account'}><Account signedIn={signedIn} locale={locale} /></div>
          <div hidden={!signedIn || page !== '/alerts'}><Alerts /></div>
          <div hidden={!signedIn || !booking}><Doctors /></div>
        </div>
        <div className="route-page route-emergency wrap content" hidden={page !== '/sos'}><Emergency /></div>
        {guideRoutes.includes(page) && <div className="route-page wrap content"><GuidePage key={page} page={page} locale={locale} textSize={textSize} /></div>}
        {!known && <div className="route-page wrap content"><NotFound key={page} locale={locale} path={page} /></div>}
      </main>
      <Footer locale={locale} page={page} />
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
