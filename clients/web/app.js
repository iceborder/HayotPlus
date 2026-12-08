import { createBooking } from './booking.js';
import { createUpdates, labels } from './updates.js';
import { pageFromUrl } from './routes.js';
import { districts, districtLabelColumn } from './districts.js';

const keys = 'skip air care city headline intro seeAir account caption airTitle airBody demo refresh fresh stale unavailable source station time quality synthetic careTitle careBody accountBody name home choose register save catalog logout error saved empty sosTitle sosStart cancel dial countdown cancelled large demoCatalog loading demoDistrict freshnessUnknown sourceUnspecified qualityUnknown timeUnknown browserProfile browserDemoNote serverUnavailable'.split(' ');
const translations = {
  "ru": "К основному содержанию|Воздух|Врачи|Ташкент · Узбекистан|Дышите свободнее.|Узнавайте о качестве воздуха и находите врача в Ташкенте.|Посмотреть воздух|Личный кабинет|Западный Тянь-Шань · иллюстрация|Что в воздухе сегодня?|В карточке видны источник, время и качество наблюдения.|Учебная версия|Обновить данные|Пример наблюдения|Устаревшее наблюдение|Данных пока нет|Источник|Станция|Время Ташкента|Качество|Синтетические данные|Найдите своего врача.|В учебном кабинете можно открыть каталог врачей и клиник.|Для учебной регистрации укажите вымышленное имя и район дома.|Вымышленное имя|Район дома|Выберите район|Создать учебный профиль|Сохранить район|Открыть каталог|Выйти|Не удалось выполнить запрос. Попробуйте ещё раз.|Район сохранён.|Врачей пока нет.|Экстренная помощь|Подготовить вызов 112|Отменить|Открыть набор 112|Вызов можно отменить в течение 3 секунд.|Вызов отменён.|Крупный текст|Учебный каталог|Подключение…|Учебный район|Свежесть неизвестна: время наблюдения не указано|Источник не указан|Качество не указано|Время не указано|Профиль сохранён в этом браузере.|Учебный профиль в этом браузере: только вымышленные данные. Имя не сохраняется и не отправляется.|Действие недоступно в статической сборке: нужен сервер.",
  "uz-Latn": "Asosiy mazmunga o‘tish|Havo|Shifokorlar|Toshkent · O‘zbekiston|Erkin nafas oling.|Toshkentdagi havo sifati bilan tanishing va shifokor toping.|Havo sifatini ko‘rish|Shaxsiy kabinet|G‘arbiy Tyanshan · illyustratsiya|Bugun havo qanday?|Kartada kuzatuv manbasi, vaqti va sifati ko‘rsatiladi.|Sinov versiyasi|Ma’lumotni yangilash|Kuzatuv namunasi|Eskirgan kuzatuv|Hozircha ma’lumot yo‘q|Manba|Stansiya|Toshkent vaqti|Sifat|Sintetik ma’lumotlar|Shifokoringizni toping.|Sinov kabinetida shifokorlar va klinikalar katalogini oching.|Sinov ro‘yxatidan o‘tish uchun to‘qima ism va uy tumanini kiriting.|To‘qima ism|Uy tumani|Tumanni tanlang|Sinov profilini yaratish|Tumanni saqlash|Katalogni ochish|Chiqish|So‘rov bajarilmadi. Qayta urinib ko‘ring.|Tuman saqlandi.|Hozircha shifokorlar yo‘q.|Shoshilinch yordam|112 qo‘ng‘irog‘ini tayyorlash|Bekor qilish|112 raqamini terish|Qo‘ng‘iroqni 3 soniya ichida bekor qilish mumkin.|Qo‘ng‘iroq bekor qilindi.|Katta matn|Sinov katalogi|Ulanmoqda…|Sinov tumani|Yangilik noma’lum: kuzatuv vaqti ko‘rsatilmagan|Manba ko‘rsatilmagan|Sifat ko‘rsatilmagan|Vaqt ko‘rsatilmagan|Profil shu brauzerda saqlandi.|Sinov profil shu brauzerda: faqat o‘ylab topilgan ma’lumotlar. Ism saqlanmaydi va yuborilmaydi.|Amal statik yig‘ilmada mavjud emas: server kerak.",
  "uz-Cyrl": "Асосий мазмунга ўтиш|Ҳаво|Шифокорлар|Тошкент · Ўзбекистон|Эркин нафас олинг.|Тошкентдаги ҳаво сифати билан танишинг ва шифокор топинг.|Ҳаво сифатини кўриш|Шахсий кабинет|Ғарбий Тянь-Шань · иллюстрация|Бугун ҳаво қандай?|Картада кузатув манбаси, вақти ва сифати кўрсатилади.|Синов версияси|Маълумотни янгилаш|Кузатув намунаси|Эскирган кузатув|Ҳозирча маълумот йўқ|Манба|Станция|Тошкент вақти|Сифат|Синтетик маълумотлар|Шифокорингизни топинг.|Синов кабинетида шифокорлар ва клиникалар каталогини очинг.|Синов рўйхатидан ўтиш учун тўқима исм ва уй туманини киритинг.|Тўқима исм|Уй тумани|Туманни танланг|Синов профилини яратиш|Туманни сақлаш|Каталогни очиш|Чиқиш|Сўров бажарилмади. Қайта уриниб кўринг.|Туман сақланди.|Ҳозирча шифокорлар йўқ.|Шошилинч ёрдам|112 қўнғироғини тайёрлаш|Бекор қилиш|112 рақамини териш|Қўнғироқни 3 сония ичида бекор қилиш мумкин.|Қўнғироқ бекор қилинди.|Катта матн|Синов каталоги|Уланмоқда…|Синов тумани|Янгилик номаълум: кузатув вақти кўрсатилмаган|Манба кўрсатилмаган|Сифат кўрсатилмаган|Вақт кўрсатилмаган|Профил шу браузерда сақланди.|Синов профил шу браузерда: фақат ўйлаб топилган маълумотлар. Исм сақланмайди ва юборилмайди.|Амал статик йиғилмада мавжуд эмас: сервер керак.",
  "en": "Skip to main content|Air|Doctors|Tashkent · Uzbekistan|Breathe easier.|Check the air quality in Tashkent and find a doctor.|Check the air|My account|Western Tian Shan · illustration|What’s in the air today?|See the source, time and quality of the observation.|Demo version|Refresh data|Sample observation|Outdated observation|No data yet|Source|Station|Tashkent time|Quality|Synthetic data|Find your doctor.|The demo account gives you access to the doctor and clinic directory.|Use a fictional name and select your home district for a demo account.|Fictional name|Home district|Choose a district|Create a demo account|Save district|Open directory|Sign out|Request failed. Please try again.|District saved.|No doctors yet.|Emergency help|Prepare to call 112|Cancel|Open dialer for 112|You can cancel the call within 3 seconds.|Call cancelled.|Large text|Demo directory|Connecting…|Demo district|Freshness unknown: observation time is missing|Source not specified|Quality not specified|Time not specified|Profile saved in this browser.|Demo profile in this browser: fictional data only. The name is not stored or sent.|Action is unavailable in the static build: a server is required."
};
const el = id => document.getElementById(id);
function readPreference(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function storePreference(key, value) {
  try { localStorage.setItem(key, value); } catch { /* The setting still applies to this page. */ }
}
// Static demo build: VITE_HAYOTPLUS_STATIC_DEMO=1 is set only explicitly at build
// time; the regular Django setup builds without it and behaves exactly as before.
// The demo profile lives in this browser: the flag and districts only — the name
// is never stored or sent.
const staticDemo = import.meta.env.VITE_HAYOTPLUS_STATIC_DEMO === '1';
const staticProfileKey = 'hayot-static-demo-profile';
function readStaticProfile() {
  if (!staticDemo) return null;
  try {
    const value = JSON.parse(localStorage.getItem(staticProfileKey));
    return value && typeof value === 'object' ? value : null;
  } catch { return null; }
}
function writeStaticProfile(places) {
  try { localStorage.setItem(staticProfileKey, JSON.stringify(places)); } catch { /* In-memory for this page load. */ }
}
function clearStaticProfile() {
  try { localStorage.removeItem(staticProfileKey); } catch { /* ignore */ }
}
let locale = readPreference('hayot-locale');
if (!Object.hasOwn(translations, locale)) locale = 'ru';
let words;
let signedIn = false;
const placeFields = ['home', 'work', 'school'];
let accountMessage = '';
let sosMessage = '';
let timer;
let trainingTimer;
let trainingMessage = '';
const booking = createBooking(api, () => locale, districts);
const updates = createUpdates(api, () => locale, districts);

function renderLanguage() {
  words = Object.fromEntries(translations[locale].split('|').map((value, index) => [keys[index], value]));
  document.documentElement.lang = locale;
  for (const node of document.querySelectorAll('[data-t]')) node.textContent = words[node.dataset.t];
  for (const select of [el('home'), ...placeFields.map(field => el('saved-' + field))]) {
    const selected = select.value;
    const column = districtLabelColumn(locale);
    const placeholder = ['home', 'saved-home'].includes(select.id) ? words.choose : labels(locale).noPlace;
    select.replaceChildren(new Option(placeholder, ''), ...districts.map(row => new Option(row[column], row[0])));
    select.value = selected;
  }
  el('account-status').textContent = words[accountMessage] || '';
  el('sos-status').textContent = words[sosMessage] || '';
  booking.translate();
  updates.render();
  el('training-status').textContent = labels(locale)[trainingMessage] || '';
  if (staticDemo) {
    for (const node of document.querySelectorAll('[data-t="demo"]')) node.textContent = words.browserProfile;
    for (const node of document.querySelectorAll('[data-t="accountBody"]')) node.textContent = words.browserDemoNote;
    if (signedIn) el('alerts-status').textContent = words.serverUnavailable;
  }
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

function accountStatus(key) {
  accountMessage = key;
  el('account-status').textContent = words[key] || '';
}

function showProfile(active) {
  signedIn = active;
  document.dispatchEvent(new CustomEvent('hayot:session', { detail: active }));
  el('registration').hidden = active;
  el('profile').hidden = !active;
  el('register-intro').hidden = active;
  if (staticDemo) {
    // Server-backed surfaces are honestly marked instead of imitating a subscription.
    updates.setActive(false);
    el('notification-settings').hidden = true;
    el('preferences-button').hidden = true;
    el('alerts-status').textContent = active ? words.serverUnavailable : '';
  } else {
    updates.setActive(active);
  }
  if (!active) booking.close();
}

function updatePage(path = pageFromUrl(location)) {
  updatePageTitle(path);
  if (signedIn && !staticDemo && path === '/doctors') booking.open({ focus: false });
  if (signedIn && !staticDemo && path === '/appointments') booking.openVisits({ focus: false });
  if (signedIn && staticDemo && (path === '/doctors' || path === '/appointments')) {
    el('catalog').hidden = false;
    el('booking-status').textContent = words.serverUnavailable;
  }
  if (path !== '/sos') {
    clearTimeout(timer);
    el('sos-cancel').hidden = el('sos-dial').hidden = true;
    el('sos-start').hidden = false;
    setSos('');
    resetTraining();
  }
}

function updatePageTitle(path) {
  const heading = document.querySelector('main > div:not([hidden]) h1');
  document.title = path === '/' || !heading?.textContent ? 'HayotPlus' : `${heading.textContent} · HayotPlus`;
}

function displayPlaces(places) {
  for (const field of placeFields) el('saved-' + field).value = places[field] || '';
  updates.setPlaces(places);
}

async function savePlaces(values) {
  if (staticDemo) {
    const places = Object.fromEntries(placeFields.map(field => [field, values[field] || '']));
    writeStaticProfile(places);
    displayPlaces(places);
    accountStatus('saved');
    document.dispatchEvent(new Event('hayot:district'));
    return;
  }
  const saved = await api('/api/v1/profile/places/', 'PATCH', values);
  displayPlaces(saved);
  accountStatus('saved');
  updates.refresh();
  document.dispatchEvent(new Event('hayot:district'));
}

el('registration').addEventListener('submit', async event => {
  event.preventDefault();
  const submit = event.submitter;
  const home = el('home').value;
  submit.disabled = true;
  accountStatus('loading');
  try {
    if (staticDemo) {
      // Browser-only demo profile: the fictional name is not read, stored or sent.
      showProfile(true);
      await savePlaces({ home });
      accountStatus('browserProfile');
      el('registration').reset();
      updatePage();
    } else {
      await api('/api/v1/demo/register/', 'POST', { name: el('name').value });
      showProfile(true);
      el('registration').reset();
      el('saved-home').value = home;
      try {
        await savePlaces({ home });
      } finally {
        updatePage();
      }
    }
  } catch { accountStatus('error'); }
  finally {
    submit.disabled = false;
    if (signedIn && document.activeElement === document.body) {
      document.querySelector('main > div:not([hidden]) .cabinet-title')?.focus();
    }
  }
});

el('places').addEventListener('submit', async event => {
  event.preventDefault();
  event.submitter.disabled = true;
  try {
    await savePlaces(Object.fromEntries(placeFields.map(field => [field, el('saved-' + field).value])));
  }
  catch { accountStatus('error'); }
  finally { event.submitter.disabled = false; }
});

el('logout').addEventListener('click', async event => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    if (staticDemo) {
      clearStaticProfile();
      displayPlaces({});
      showProfile(false);
      el('name').focus();
      accountStatus('');
    } else {
      await api('/api/v1/logout/', 'POST', {});
      displayPlaces({});
      showProfile(false);
      el('name').focus();
      accountStatus('');
    }
  } catch { accountStatus('error'); }
  finally { button.disabled = false; }
});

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
  updatePageTitle(pageFromUrl(location));
}
function setTextSize(size) {
  if (!['100', '115', '125', '130', '150', '200'].includes(size)) size = '100';
  document.documentElement.dataset.textSize = size;
  el('text-size').value = size;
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
el('text-size').addEventListener('change', event => setTextSize(event.target.value));
renderLanguage();
setTextSize(readPreference('hayot-text-size') || (readPreference('hayot-large') === 'true' ? '125' : '100'));
setHighContrast(readPreference('hayot-high-contrast') === 'true');
showProfile(false);
updatePage();
function restoreSession() {
  if (staticDemo) {
    // The static build has no backend: restore the browser-only demo profile.
    const stored = readStaticProfile();
    if (stored) {
      showProfile(true);
      displayPlaces(Object.fromEntries(placeFields.map(field => [field, typeof stored[field] === 'string' ? stored[field] : ''])));
      updatePage();
    }
    return;
  }
  (async () => {
    try {
      const session = await api('/session-bootstrap');
      if (session.offline_account) {
        showProfile(true);
        updatePage();
        displayPlaces(await api('/api/v1/profile/places/'));
      }
    } catch {
      accountStatus('error');
    }
  })();
}
restoreSession();
