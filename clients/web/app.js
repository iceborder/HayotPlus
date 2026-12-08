import { createUpdates, labels } from './updates.js';
import { pageFromUrl } from './routes.js';
import { districts } from './districts.js';

const keys = 'demo sosTitle sosStart cancel dial countdown cancelled sosIntro'.split(' ');
const translations = {
"ru": "Учебная версия|Экстренная помощь|Подготовить вызов 112|Отменить|Открыть набор 112|Вызов можно отменить в течение 3 секунд.|Вызов отменён.|Кнопка набора появится через 3 секунды после подготовки. Открытие приложения звонков — отдельное нажатие.",
"uz-Latn": "Sinov versiyasi|Shoshilinch yordam|112 qo‘ng‘irog‘ini tayyorlash|Bekor qilish|112 raqamini terish|Qo‘ng‘iroqni 3 soniya ichida bekor qilish mumkin.|Qo‘ng‘iroq bekor qilindi.|Terish tugmasi tayyorlangandan 3 soniya keyin paydo bo‘ladi. Qo‘ng‘iroq ilovasini ochish — alohida bosish.",
"uz-Cyrl": "Синов версияси|Шошилинч ёрдам|112 қўнғироғини тайёрлаш|Бекор қилиш|112 рақамини териш|Қўнғироқни 3 сония ичида бекор қилиш мумкин.|Қўнғироқ бекор қилинди.|Териш тугмаси тайёрлангандан 3 сония кейин пайдо бўлади. Қўнғироқ иловасини очиш — алоҳида босиш.",
"en": "Demo version|Emergency help|Prepare to call 112|Cancel|Open dialer for 112|You can cancel the call within 3 seconds.|Call cancelled.|The dial button appears 3 seconds after preparation. Opening the dialer is a separate press."
};
export function bootApp() {
  const el = id => document.getElementById(id);
  function readPreference(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function storePreference(key, value) {
    try { localStorage.setItem(key, value); } catch { /* The setting still applies to this page. */ }
  }
  const staticDemo = import.meta.env.VITE_HAYOTPLUS_STATIC_DEMO === '1';
  let locale = readPreference('hayot-locale');
  if (!Object.hasOwn(translations, locale)) locale = 'ru';
  let words;
  let sosMessage = '';
  let timer;
  let trainingTimer;
  let trainingMessage = '';
  const updates = createUpdates(api, () => locale, districts);

  function renderLanguage() {
    words = Object.fromEntries(translations[locale].split('|').map((value, index) => [keys[index], value]));
    document.documentElement.lang = locale;
    for (const node of document.querySelectorAll('[data-t]')) node.textContent = words[node.dataset.t];
    el('sos-status').textContent = words[sosMessage] || '';
    if (pageFromUrl(location) === '/sos') document.title = words.sosTitle + ' · HayotPlus';
    updates.render();
    el('training-status').textContent = labels(locale)[trainingMessage] || '';
    document.dispatchEvent(new CustomEvent('hayot:locale', { detail: locale }));
  }

  async function api(path, method = 'GET', body, headers = {}) {
    if (staticDemo && path.startsWith('/api/')) throw new Error('static-demo');
    if (method !== 'GET') {
      const csrf = document.cookie.split('; ').find(cookie => cookie.startsWith('csrftoken='));
      if (csrf) headers['X-CSRFToken'] = csrf.slice('csrftoken='.length);
      headers['Content-Type'] = 'application/json';
    }
    const response = await fetch(path, {
      method, headers, credentials: 'same-origin', cache: 'no-store',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) throw new Error(String(response.status));
    return response.status === 204 ? null : response.json();
  }

  function updatePage(path = pageFromUrl(location)) {
    if (path !== '/sos') {
      clearTimeout(timer);
      el('sos-cancel').hidden = el('sos-dial').hidden = true;
      el('sos-start').hidden = false;
      setSos('');
      resetTraining();
    }
  }

  document.addEventListener('hayot:navigation', event => updatePage(event.detail));

  function setSos(key) {
    sosMessage = key;
    el('sos-status').textContent = words[key] || '';
  }

  el('sos-start').addEventListener('click', () => {
    el('sos-start').hidden = el('sos-dial').hidden = true;
    el('sos-cancel').hidden = false;
    el('sos-cancel').focus();
    setSos('countdown');
    timer = setTimeout(() => {
      el('sos-cancel').hidden = true;
      el('sos-start').hidden = el('sos-dial').hidden = false;
      setSos('');
      el('sos-dial').focus();
    }, 3000);
  });
  el('sos-cancel').addEventListener('click', () => {
    clearTimeout(timer);
    el('sos-cancel').hidden = true;
    el('sos-start').hidden = false;
    el('sos-start').focus();
    setSos('cancelled');
  });

  function setTraining(key) {
    trainingMessage = key;
    el('training-status').textContent = labels(locale)[key] || '';
  }

  function resetTraining(status = '', focus = false) {
    clearTimeout(trainingTimer);
    el('training-cancel').hidden = true;
    el('training-start').hidden = false;
    setTraining(status);
    if (focus) el('training-start').focus();
  }

  el('training-start').addEventListener('click', () => {
    el('training-start').hidden = true;
    el('training-cancel').hidden = false;
    el('training-cancel').focus();
    setTraining('trainingCountdown');
    trainingTimer = setTimeout(() => resetTraining('trainingDone', true), 3000);
  });
  el('training-cancel').addEventListener('click', () => resetTraining('trainingCancelled', true));

  function setLocale(value) {
    if (!Object.hasOwn(translations, value)) return;
    locale = value;
    storePreference('hayot-locale', locale);
    renderLanguage();
  }
  function setTextSize(size) {
    if (!['100', '115', '125', '130', '150', '200'].includes(size)) size = '100';
    document.documentElement.dataset.textSize = size;
    storePreference('hayot-text-size', size);
    document.dispatchEvent(new CustomEvent('hayot:text-size', { detail: size }));
  }
  function setHighContrast(enabled) {
    document.documentElement.dataset.highContrast = String(enabled);
    storePreference('hayot-high-contrast', String(enabled));
    document.dispatchEvent(new CustomEvent('hayot:high-contrast', { detail: enabled }));
  }
  document.addEventListener('hayot:preference', ({ detail }) => {
    if (detail.name === 'locale') setLocale(detail.value);
    if (detail.name === 'textSize') setTextSize(detail.value);
    if (detail.name === 'highContrast') setHighContrast(detail.value);
  });
  renderLanguage();
  setTextSize(readPreference('hayot-text-size') || (readPreference('hayot-large') === 'true' ? '125' : '100'));
  setHighContrast(readPreference('hayot-high-contrast') === 'true');
  updatePage();

  async function restoreAlertsSession() {
    if (staticDemo) return;
    try {
      const session = await api('/session-bootstrap');
      if (!session.offline_account) return;
      document.dispatchEvent(new CustomEvent('hayot:session', { detail: true }));
      updates.setActive(true);
      const places = await api('/api/v1/profile/places/');
      updates.setPlaces(places);
    } catch {
      // Public pages remain available independently of the personal warnings service.
    }
  }

  let sessionRestored = false;
  function restoreOutsideSos(path) {
    if (path === '/sos' || sessionRestored) return;
    sessionRestored = true;
    restoreAlertsSession();
  }
  restoreOutsideSos(pageFromUrl(location));
  document.addEventListener('hayot:navigation', event => restoreOutsideSos(event.detail));
}
