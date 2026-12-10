import { districtLabelColumn } from './districts.js';

const keys = 'alerts current history noCurrent noHistory until expired source useful notUseful rated loading error retry sessionRequired synthetic denied'.split(' ');
const copy = {
"ru": "Предупреждения|Действующие|История|Действующих предупреждений нет.|В истории пока нет сообщений.|Действует до|Срок истёк|Источник сообщения|Полезно|Не полезно|Оценка сохранена.|Загрузка…|Запрос не выполнен. Попробуйте ещё раз.|Повторить|Лента требует действующей сессии пациента. Вход в этой версии сайта пока недоступен.|Синтетические данные|Доступ к предупреждениям для этой сессии закрыт.",
"uz-Latn": "Ogohlantirishlar|Amaldagi|Tarix|Amaldagi ogohlantirishlar yo‘q.|Tarixda hozircha xabarlar yo‘q.|Amal qilish muddati|Muddati tugagan|Xabar manbasi|Foydali|Foydasiz|Baho saqlandi.|Yuklanmoqda…|So‘rov bajarilmadi. Qayta urinib ko‘ring.|Qayta urinish|Lentani ko‘rish uchun bemorning faol seansi kerak. Saytning bu versiyasida kirish hali mavjud emas.|Sintetik ma’lumotlar|Bu seansda ogohlantirishlarni ko‘rib bo‘lmaydi.",
"uz-Cyrl": "Огоҳлантиришлар|Амалдаги|Тарих|Амалдаги огоҳлантиришлар йўқ.|Тарихда ҳозирча хабарлар йўқ.|Амал қилиш муддати|Муддати тугаган|Хабар манбаси|Фойдали|Фойдасиз|Баҳо сақланди.|Юкланмоқда…|Сўров бажарилмади. Қайта уриниб кўринг.|Қайта уриниш|Лентани кўриш учун беморнинг фаол сеанси керак. Сайтнинг бу версиясида кириш ҳали мавжуд эмас.|Синтетик маълумотлар|Бу сеансда огоҳлантиришларни кўриб бўлмайди.",
"en": "Warnings|Active|History|No active warnings.|No messages in history yet.|Valid until|Expired|Message source|Helpful|Not helpful|Feedback saved.|Loading…|Request failed. Please try again.|Retry|The feed requires an active patient session. Sign-in is currently unavailable on this version of the site.|Synthetic data|This session cannot access warnings."
};
const planCopy = {
  "ru": "Что такое PM2.5?|Это взвешенные частицы диаметром до 2,5 микрометра. Значение в мкг/м³ показывает их концентрацию в воздухе.|Район работы · необязательно|Район школы или сада · необязательно|Сохранить места|Размер текста|Так выглядит текст выбранного размера.|Район предупреждения|Все сохранённые районы|Для выбранного района сообщений нет.|Тренировка SOS|Попробуй отсчёт в учебном режиме. Звонок и отправка данных недоступны.|Начать тренировку|Учебный отсчёт · 3 секунды. Можно отменить.|Тренировка завершена. Звонка не было.|Тренировка отменена.|Не указано",
  "uz-Latn": "PM2.5 nima?|Bular diametri 2,5 mikrometrgacha bo‘lgan mayda zarrachalar. µg/m³ qiymati ularning havodagi konsentratsiyasini bildiradi.|Ish tumani · ixtiyoriy|Maktab yoki bog‘cha tumani · ixtiyoriy|Joylarni saqlash|Matn o‘lchami|Matn tanlangan o‘lchamda shunday ko‘rinadi.|Ogohlantirish tumani|Barcha saqlangan tumanlar|Tanlangan tuman uchun xabarlar yo‘q.|SOS mashqi|Sinov rejimida sanoqni sinab ko‘ring. Qo‘ng‘iroq va ma’lumot yuborish o‘chirilgan.|Mashqni boshlash|Sinov sanog‘i · 3 soniya. Bekor qilish mumkin.|Mashq tugadi. Qo‘ng‘iroq bo‘lmadi.|Mashq bekor qilindi.|Ko‘rsatilmagan",
  "uz-Cyrl": "PM2.5 нима?|Булар диаметри 2,5 микрометргача бўлган майда заррачалар. µg/m³ қиймати уларнинг ҳаводаги концентрациясини билдиради.|Иш тумани · ихтиёрий|Мактаб ёки боғча тумани · ихтиёрий|Жойларни сақлаш|Матн ўлчами|Матн танланган ўлчамда шундай кўринади.|Огоҳлантириш тумани|Барча сақланган туманлар|Танланган туман учун хабарлар йўқ.|SOS машқи|Синов режимида саноқни синаб кўринг. Қўнғироқ ва маълумот юбориш ўчирилган.|Машқни бошлаш|Синов саноғи · 3 сония. Бекор қилиш мумкин.|Машқ тугади. Қўнғироқ бўлмади.|Машқ бекор қилинди.|Кўрсатилмаган",
  "en": "What is PM2.5?|These airborne particles measure up to 2.5 micrometres across. The µg/m³ value is their concentration in the air.|Work district · optional|School or daycare district · optional|Save places|Text size|This is a preview at the selected size.|Warning district|All saved districts|No messages for this district.|SOS training|Try the countdown in demo mode. Calling and data sharing are disabled.|Start training|Demo countdown · 3 seconds. You can cancel.|Training complete. No call was made.|Training cancelled.|Not specified"
};
const planKeys = 'pmMeaning pmExplanation work school savePlaces textSize textSample alertDistrict allDistricts noDistrict training trainingExplanation trainingStart trainingCountdown trainingDone trainingCancelled noPlace'.split(' ');
const el = id => document.getElementById(id);

export function labels(locale) {
  return Object.fromEntries([
    ...copy[locale].split('|').map((text, index) => [keys[index], text]),
    ...planCopy[locale].split('|').map((text, index) => [planKeys[index], text]),
  ]);
}

function node(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

export function createUpdates(api, locale, districts) {
  const list = el('alerts-list');
  const status = el('alerts-status');
  let current = true;
  let active = false;
  let entries = [];
  let alertMessage = '';
  let alertRequest = 0;
  let selectedDistrict = '';
  let savedDistricts = [];

  function render() {
    const t = labels(locale());
    for (const element of document.querySelectorAll('[data-extra]')) element.textContent = t[element.dataset.extra];
    el('alerts-current').setAttribute('aria-pressed', String(current));
    el('alerts-history').setAttribute('aria-pressed', String(!current));
    list.replaceChildren();
    const format = new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tashkent' });
    const districtColumn = districtLabelColumn(locale());
    const select = el('alert-district');
    select.replaceChildren(new Option(t.allDistricts, ''), ...districts
      .filter(row => savedDistricts.includes(row[0]) || entries.some(entry => entry.district === row[0]))
      .map(row => new Option(row[districtColumn], row[0])));
    if (![...select.options].some(option => option.value === selectedDistrict)) selectedDistrict = '';
    select.value = selectedDistrict;
    const filtered = entries.filter(entry => !selectedDistrict || !entry.district || entry.district === selectedDistrict);
    status.textContent = t[alertMessage || (!filtered.length && selectedDistrict ? 'noDistrict' : '')] || '';
    status.className = alertMessage === 'error' ? 'alerts-error' : '';
    el('alerts-retry').hidden = alertMessage !== 'error';
    for (const entry of filtered) {
      const card = node('article');
      card.className = 'alert-entry';
      const district = districts.find(row => row[0] === entry.district)?.[districtColumn] || entry.district;
      const when = `${entry.expired ? t.expired : t.until} · ${format.format(new Date(entry.valid_until))}`;
      if (entry.synthetic) card.append(node('small', t.synthetic));
      card.append(node('strong', district), node('small', when), node('p', entry.original_text));
      try {
        const source = new URL(entry.source_url);
        if (source.protocol === 'https:' || source.protocol === 'http:') {
          const link = node('a', t.source);
          link.className = 'text-link';
          link.href = source.href;
          card.append(link);
        }
      } catch {
        // A malformed source leaves the original message visible.
      }
      const actions = node('div');
      actions.className = 'actions';
      for (const useful of [true, false]) {
        const button = node('button', useful ? t.useful : t.notUseful);
        button.type = 'button';
        button.className = 'button secondary';
        button.setAttribute('aria-pressed', String(entry.useful === useful));
        button.addEventListener('click', () => rate(entry, useful, actions));
        actions.append(button);
      }
      card.append(actions);
      list.append(card);
    }
  }

  async function rate(entry, useful, actions) {
    const request = alertRequest;
    for (const button of actions.children) button.disabled = true;
    try {
      const result = await api(`/api/v1/notifications/broadcast-history/${entry.id}/feedback/`, 'PUT', { useful });
      if (request !== alertRequest) return;
      entry.useful = result.useful;
      alertMessage = 'rated';
    } catch {
      if (request !== alertRequest) return;
      alertMessage = 'error';
    }
    status.textContent = labels(locale())[alertMessage];
    for (const [index, button] of [...actions.children].entries()) {
      button.disabled = false;
      button.setAttribute('aria-pressed', String(entry.useful === (index === 0)));
    }
    if (!document.activeElement || document.activeElement === document.body) actions.children[useful ? 0 : 1].focus();
  }

  async function refresh() {
    if (!active) return;
    const request = ++alertRequest;
    entries = [];
    alertMessage = 'loading';
    render();
    try {
      const { results } = await api('/api/v1/notifications/broadcast-history/');
      if (request !== alertRequest) return;
      entries = current ? results.filter(item => !item.expired) : results;
      alertMessage = entries.length ? '' : current ? 'noCurrent' : 'noHistory';
    } catch (error) {
      if (request !== alertRequest) return;
      alertMessage = ['401', '403'].includes(error.message) ? 'denied' : 'error';
    }
    render();
  }

  el('alerts-current').addEventListener('click', () => { current = true; refresh(); });
  el('alerts-retry').addEventListener('click', () => refresh());
  el('alerts-history').addEventListener('click', () => { current = false; refresh(); });
  el('alert-district').addEventListener('change', event => {
    selectedDistrict = event.target.value;
    if (alertMessage === 'rated') alertMessage = '';
    render();
  });
  return {
    render, refresh,
    setPlaces(places) {
      savedDistricts = Object.values(places);
      if (!savedDistricts.includes(selectedDistrict)) selectedDistrict = '';
      render();
    },
    setActive(value) {
      active = value;
      el('alerts-controls').hidden = !active;
      el('alert-filter').hidden = !active;
      if (active) refresh();
      else {
        alertRequest++;
        entries = [];
        savedDistricts = [];
        selectedDistrict = '';
        current = true;
        alertMessage = '';
        render();
      }
    },
  };
}
