import { pageDescription } from './page-descriptions.js';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { bootApp } from './app.js';
import { createRoot } from 'react-dom/client';
import { Air, Alerts, Emergency, Home } from './pages.jsx';
import { Today } from './today.jsx';
import { Geomagnetic } from './geomagnetic.jsx';
import { Header } from './home-hero.jsx';
import { Footer } from './site-footer.jsx';
import { GuidePage } from './guide-pages.jsx';
import { NotFound } from './not-found.jsx';
import { AuthPage } from './auth-page.jsx';
import { authRoutes, guideRoutes, pageFromUrl, routes } from './routes.js';
import { staticDemo } from './session-api.js';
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
import './journal.css';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sos-worker.js').catch(() => {});
}

const oldLinks = {
  '#air': '/air', '#alerts': '/alerts', '#care': '/today', '#account': '/today', '#sos': '/sos',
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
    history.replaceState(null, '', oldPath);
    return oldPath;
  }
  if (routes.includes(path)) {
    if (path !== location.pathname + location.search) history.replaceState(null, '', path + location.hash);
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
  const [signedIn, setSignedIn] = useState(null);
  const [alertsAccess, setAlertsAccess] = useState(false);
  const main = useRef(null);
  const first = useRef(true);
  const known = routes.includes(page);
  const auth = authRoutes.includes(page);
  // Decorative journal background: home and Today keep their AGY photos, /sos gets
  // a quiet far backdrop without motion, everything else a darkened photo with a
  // single 900 ms zoom. Remounted per route for the view-transition fold.
  const journalImage = page === '/air' ? 'journal-air'
    : page === '/alerts' ? 'journal-alerts'
    : auth || ['/', '/today', '/geomagnetic'].includes(page) ? null
    : 'journal-guide';

  useEffect(() => {
    let transition;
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
      const href = next + url.hash;
      // Original path is captured before pushState: after it, location already
      // points at the next URL and cannot be used for the from-SOS check.
      const fromPath = pageFromUrl(location);
      const samePage = next === fromPath;
      transition?.skipTransition();
      if (href !== location.pathname + location.search + location.hash) history.pushState(null, '', href);
      const apply = () => {
        if (href !== location.pathname + location.search + location.hash) return;
        if (samePage) {
          if (!focusRouteAnchor()) {
            main.current.querySelector(':scope > div:not([hidden]) h1')?.focus({ preventScroll: true });
            window.scrollTo({ top: 0, behavior: 'instant' });
          }
        }
        setPage(next);
      };
      // Journal fold only for ordinary pointer clicks: keyboard activation,
      // history, high contrast, reduced motion and any transition to or from
      // SOS stay instant. Routing and focus are never delayed.
      const instant = event.detail === 0
        || samePage
        || document.documentElement.dataset.highContrast === 'true'
        || matchMedia('(prefers-reduced-motion: reduce)').matches
        || next === '/sos' || fromPath === '/sos'
        || typeof document.startViewTransition !== 'function';
      if (instant) apply();
      else {
        const turn = document.startViewTransition(() => flushSync(apply));
        transition = turn;
        const clear = () => { if (transition === turn) transition = null; };
        turn.finished.then(clear, clear);
      }
    };
    const handleBack = () => {
      transition?.skipTransition();
      setPage(initialPage());
    };
    document.addEventListener('click', handleClick);
    window.addEventListener('popstate', handleBack);
    return () => {
      transition?.skipTransition();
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
    if (page === '/') { document.title = 'HayotPlus'; return; }
    const heading = main.current.querySelector(':scope > div:not([hidden]) h1');
    if (heading?.textContent) document.title = `${heading.textContent} · HayotPlus`;
  }, [page, locale, known, signedIn]);

  // Stage 6: keep <html lang> in sync with the active locale for screen readers.
  useEffect(() => {
    document.documentElement.lang = locale;
    document.querySelector('meta[name="description"]').content = pageDescription(page, locale);
  }, [page, locale]);

  useLayoutEffect(() => {
    const changeLanguage = event => setLocale(event.detail);
    const changeTextSize = event => setTextSize(event.detail);
    const changeContrast = event => setHighContrast(event.detail);
    const changeAccount = event => setSignedIn(event.detail);
    const changeSession = event => setAlertsAccess(event.detail);
    document.addEventListener('hayot:locale', changeLanguage);
    document.addEventListener('hayot:text-size', changeTextSize);
    document.addEventListener('hayot:high-contrast', changeContrast);
    document.addEventListener('hayot:account-session', changeAccount);
    document.addEventListener('hayot:session', changeSession);
    try {
      bootApp();
    } catch (error) {
      console.error(error);
      document.getElementById('boot-error').hidden = false;
    }
    return () => {
      document.removeEventListener('hayot:locale', changeLanguage);
      document.removeEventListener('hayot:text-size', changeTextSize);
      document.removeEventListener('hayot:high-contrast', changeContrast);
      document.removeEventListener('hayot:account-session', changeAccount);
      document.removeEventListener('hayot:session', changeSession);
    };
  }, []);

  return (
    <>
      <Header page={page === '/air/sources' ? '/air' : auth ? '/login' : page} exactPage={page} locale={locale} textSize={textSize} highContrast={highContrast} onPreference={setPreference} signedIn={signedIn} />
      {journalImage && (
        <div className="journal-bg" aria-hidden="true" key={page} data-image={journalImage} data-motion={page === '/sos' ? 'none' : 'zoom'}>
          <div className="journal-photo" />
          <div className="journal-shade" />
        </div>
      )}
      <p id="boot-error" role="alert" className="wrap" hidden>{bootErrors[locale] ?? bootErrors.ru}</p>
      {staticDemo && <p className="wrap site-demo-note" data-t="demo"></p>}
      <main id="main" tabIndex={-1} ref={main}>
        <div className="route-home" hidden={page !== '/'}><Home locale={locale} active={page === '/'} /></div>
        <div className="route-page wrap content" hidden={page !== '/air'}><Air locale={locale} active={page === '/air'} /></div>
        {page === '/today' && <div className="route-page"><Today locale={locale} /></div>}
        {page === '/geomagnetic' && <div className="route-page"><Geomagnetic locale={locale} /></div>}
        <div className="route-page wrap content" hidden={page !== '/alerts'}><Alerts locale={locale} signedIn={alertsAccess} /></div>
        <div className="route-page route-emergency wrap content" hidden={page !== '/sos'}><Emergency /></div>
        {auth && <div className="route-page"><AuthPage key={page} page={page} locale={locale} signedIn={signedIn} highContrast={highContrast} /></div>}
        {guideRoutes.includes(page) && <div className="route-page wrap content"><GuidePage key={page} page={page} locale={locale} textSize={textSize} /></div>}
        {!known && <div className="route-page wrap content"><NotFound key={page} locale={locale} path={page} /></div>}
      </main>
      <Footer locale={locale} page={page} />
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
