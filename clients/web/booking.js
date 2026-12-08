import { districtLabelColumn } from './districts.js';
import { labels } from './updates.js';

const keys = 'doctors visits slots confirm chooseNew move cancel yes back loading empty emptyDoctors emptyVisits emptySlots error conflict holdUntil booked cancelled moved timezone cancelPrompt held confirmed expired cancelledState rescheduled arrived completed no_show offer accept decline decided reminders'.split(' ');
const copy = {
  "ru": "Врачи|Мои записи|Выбрать время|Подтвердить запись|Выбрать новое время|Перенести на это время|Отменить запись|Да, отменить|Назад|Загрузка…|Пока ничего нет.|Врачей пока не найдено. Попробуйте другой район.|Записей пока нет. Выберите врача и время.|Свободных слотов пока нет. Попробуйте позже.|Не удалось выполнить запрос. Попробуйте ещё раз.|Время занято или истекло. Обновите список.|Удерживается до|Запись подтверждена.|Запись отменена.|Запись перенесена.|Часовой пояс — Ташкент.|Подтвердите отмену записи.|Удержание|Подтверждена|Истекла|Отменена|Перенесена|Пациент прибыл|Завершена|Неявка|Предложение клиники|Принять|Отклонить|Решение сохранено.|Напоминания о приёмах",
  "uz-Latn": "Shifokorlar|Qabullarim|Vaqtni tanlash|Qabulni tasdiqlash|Yangi vaqtni tanlash|Shu vaqtga ko‘chirish|Qabulni bekor qilish|Ha, bekor qilish|Orqaga|Yuklanmoqda…|Hozircha hech narsa yo‘q.|Shifokorlar topilmadi. Boshqa tumanni sinab ko‘ring.|Qabullar hozircha yo‘q. Shifokor va vaqtni tanlang.|Bo‘sh vaqtlar hozircha yo‘q. Keyinroq urinib ko‘ring.|So‘rov bajarilmadi. Qayta urinib ko‘ring.|Vaqt band yoki tugagan. Ro‘yxatni yangilang.|Bandlov muddati|Qabul tasdiqlandi.|Qabul bekor qilindi.|Qabul ko‘chirildi.|Vaqt mintaqasi — Toshkent.|Qabulni bekor qilishni tasdiqlang.|Vaqtincha band|Tasdiqlangan|Muddati tugagan|Bekor qilingan|Ko‘chirilgan|Bemor keldi|Yakunlangan|Kelmagan|Klinika taklifi|Qabul qilish|Rad etish|Qaror saqlandi.|Qabul eslatmalari",
  "uz-Cyrl": "Шифокорлар|Қабулларим|Вақтни танлаш|Қабулни тасдиқлаш|Янги вақтни танлаш|Шу вақтга кўчириш|Қабулни бекор қилиш|Ҳа, бекор қилиш|Орқага|Юкланмоқда…|Ҳозирча ҳеч нарса йўқ.|Шифокорлар топилмади. Бошқа туманни синаб кўринг.|Қабуллар ҳозирча йўқ. Шифокор ва вақтни танланг.|Бўш вақтлар ҳозирча йўқ. Кейинроқ уриниб кўринг.|Сўров бажарилмади. Қайта уриниб кўринг.|Вақт банд ёки тугаган. Рўйхатни янгиланг.|Бандлов муддати|Қабул тасдиқланди.|Қабул бекор қилинди.|Қабул кўчирилди.|Вақт минтақаси — Тошкент.|Қабулни бекор қилишни тасдиқланг.|Вақтинча банд|Тасдиқланган|Муддати тугаган|Бекор қилинган|Кўчирилган|Бемор келди|Якунланган|Келмаган|Клиника таклифи|Қабул қилиш|Рад этиш|Қарор сақланди.|Қабул эслатмалари",
  "en": "Doctors|My appointments|Choose a time|Confirm appointment|Choose a new time|Move to this time|Cancel appointment|Yes, cancel|Back|Loading…|Nothing here yet.|No doctors found. Try a different district.|No appointments yet. Choose a doctor and time.|No available times. Try again later.|Request failed. Please try again.|This time is taken or has expired. Refresh the list.|Held until|Appointment confirmed.|Appointment cancelled.|Appointment moved.|Time zone — Tashkent.|Confirm that you want to cancel.|On hold|Confirmed|Expired|Cancelled|Rescheduled|Arrived|Completed|No-show|Clinic offer|Accept|Decline|Decision saved.|Appointment reminders"
};
const states = { cancelled: 'cancelledState' };

function calendarDate(value) {
  return new Date(value).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function downloadVisit(visit, locale) {
  const text = labels(locale).event;
  const calendar = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//HayotPlus//Appointments//EN',
    'BEGIN:VEVENT', `UID:${visit.id}@hayotplus.local`, `DTSTAMP:${calendarDate(Date.now())}`,
    `DTSTART:${calendarDate(visit.starts_at)}`, `SUMMARY:${text}`,
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob([calendar], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'hayotplus-appointment.ics';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const filterCopy = {
  en: ['Clinic district', 'All districts', 'Show doctors'],
  ru: ['Район клиники', 'Все районы', 'Показать врачей'],
  'uz-Latn': ['Klinika tumani', 'Barcha tumanlar', 'Shifokorlarni ko‘rsatish'],
  'uz-Cyrl': ['Клиника тумани', 'Барча туманлар', 'Шифокорларни кўрсатиш'],
};

export function createBooking(api, locale, districts) {
  const section = document.getElementById('catalog');
  const title = document.getElementById('booking-title');
  const content = document.getElementById('booking-content');
  const status = document.getElementById('booking-status');
  let view;
  let message = '';
  let focusAfterUpdate = false;
  let pending = false;
  let session = 0;
  let expiryTimer;
  let district = '';
  let requestedView;
  const deadlines = new WeakMap();

  function words() {
    return Object.fromEntries(copy[locale()].split('|').map((text, index) => [keys[index], text]));
  }

  function node(tag, text) {
    const element = document.createElement(tag);
    element.textContent = text;
    return element;
  }

  function button(text, action, primary = false) {
    const control = node('button', text);
    control.type = 'button';
    control.className = `button ${primary ? 'primary' : 'secondary'}`;
    control.disabled = pending;
    control.addEventListener('click', action);
    return control;
  }

  function date(value) {
    return new Intl.DateTimeFormat(locale(), {
      dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tashkent',
    }).format(new Date(value));
  }

  function price(amount) {
    return new Intl.NumberFormat(locale(), { style: 'currency', currency: 'UZS', maximumFractionDigits: 0 }).format(amount);
  }

  function list(results, renderItem, emptyKey = 'empty') {
    if (!results.length) { const empty = node('p', words()[emptyKey] || words().empty); empty.className = 'booking-empty'; return empty; }
    const output = node('ul');
    output.className = 'booking-list';
    for (const item of results) {
      const row = node('li');
      row.className = 'booking-item';
      renderItem(row, item);
      output.append(row);
    }
    return output;
  }

  function doctorFilters() {
    const [label, all, submitName] = filterCopy[locale()];
    const column = districtLabelColumn(locale());
    const form = document.createElement('form');
    form.className = 'booking-filters';
    const title = node('label', label);
    title.htmlFor = 'clinic-district';
    const select = document.createElement('select');
    select.id = 'clinic-district';
    select.append(new Option(all, ''), ...districts.map(row => new Option(row[column], row[0])));
    select.value = district;
    const submit = node('button', submitName);
    submit.className = 'button secondary';
    submit.disabled = pending;
    form.append(title, select, submit);
    form.addEventListener('submit', event => {
      event.preventDefault();
      district = select.value;
      showDoctors();
    });
    return form;
  }

  function deadline(hold) {
    if (!deadlines.has(hold)) {
      const duration = Date.parse(hold.hold_until) - Date.parse(hold.server_now);
      deadlines.set(hold, performance.now() + duration);
    }
    return deadlines.get(hold) - performance.now();
  }

  function holdActions(row, hold, actions = row) {
    const t = words();
    if (deadline(hold) <= 0) {
      const expired = node('p', t.expired);
      expired.className = 'visit-hold';
      row.append(expired);
      return;
    }
    const until = node('p', `${t.holdUntil} ${date(hold.hold_until)}`);
    until.className = 'visit-hold';
    row.append(until);
    actions.append(button(t.confirm, () => execute(async () => {
      await api('/api/v1/appointments/', 'POST', { hold_id: hold.id }, { 'Idempotency-Key': `web-confirm-${hold.id}` });
      return { ...await getVisits(), message: 'booked' };
    }), true));
  }

  function visitRow(row, visit) {
    const t = words();
    const state = t[states[visit.state] || visit.state] || visit.state;
    const actions = node('div');
    actions.className = 'actions visit-actions';
    const when = node('p', date(visit.starts_at));
    when.className = 'visit-date';
    const status = node('span', state);
    status.className = `visit-state visit-state-${visit.state}`;
    row.append(node('h4', visit.doctor.name), when, status, node('p', visit.doctor.address));
    if (visit.booking_reference) row.append(node('p', visit.booking_reference));
    if (visit.state === 'held') holdActions(row, visit, actions);
    if (visit.state !== 'confirmed') { row.append(actions); return; }
    actions.append(button(labels(locale()).calendar, () => downloadVisit(visit, locale())));
    actions.append(button(t.chooseNew, () => loadSlots(visit.doctor, visit)));
    actions.append(button(t.cancel, () => {
      setView({ kind: 'cancel', visit });
    }));
    const offer = visit.reschedule_offer;
    if (offer?.state === 'pending') {
      const offerLine = node('p', `${t.offer} · ${date(offer.starts_at)} · ${price(offer.price_uzs)}`);
      offerLine.className = 'visit-offer';
      row.append(offerLine);
      for (const action of ['accept', 'decline']) {
        actions.append(button(t[action], () => execute(async () => {
          await api(`/api/v1/appointments/${visit.id}/reschedule-offers/${offer.id}/`, 'PATCH', { action });
          return { ...await getVisits(), message: 'decided' };
        })));
      }
    }
    row.append(actions);
  }

  function render() {
    const t = words();
    clearTimeout(expiryTimer);
    status.textContent = t[message] || '';
    content.replaceChildren();
    if (!view) return;
    let heading = t[view.kind];
    if (view.kind === 'slots') heading = `${t.slots} · ${view.doctor.name}`;
    if (view.kind === 'hold') heading = view.hold.doctor.name;
    if (view.kind === 'move') heading = t.move;
    const label = node('h4', heading);
    label.tabIndex = -1;
    content.append(label);
    if (view.kind === 'doctors') {
      content.append(doctorFilters(), list(view.results, (row, doctor) => {
        const actions = node('div');
        actions.className = 'actions visit-actions';
        row.append(node('h4', doctor.name), node('p', [doctor.specialty, doctor.clinic, doctor.address].filter(Boolean).join(' · ')));
        actions.append(button(t.slots, () => loadSlots(doctor)));
        row.append(actions);
      }, 'emptyDoctors'));
    }
    if (view.kind === 'slots') {
      content.append(node('p', t.timezone), list(view.results, (row, slot) => {
        row.append(button(`${date(slot.starts_at)} · ${price(slot.price_uzs)}`, () => chooseSlot(slot, view.visit)));
      }, 'emptySlots'));
    }
    if (view.kind === 'hold') {
      content.append(node('p', `${date(view.hold.starts_at)} · ${price(view.hold.price_uzs)}`));
      holdActions(content, view.hold);
    }
    if (view.kind === 'visits') {
      if (view.reminders.length) {
        content.append(node('h4', t.reminders), list(view.reminders, (row, item) => {
          row.append(node('p', `${date(item.starts_at)} · ${item.address}`));
        }));
      }
      content.append(list(view.results, visitRow, 'emptyVisits'));
    }
    if (view.kind === 'cancel') {
      content.append(node('p', `${t.cancelPrompt} ${date(view.visit.starts_at)}`),
        button(t.yes, () => changeVisit(view.visit, { action: 'cancel' }, 'cancelled'), true),
        button(t.back, showVisits));
    }
    if (view.kind === 'move') {
      content.append(node('p', `${date(view.slot.starts_at)} · ${price(view.slot.price_uzs)}`),
        button(t.move, () => changeVisit(view.visit, { action: 'reschedule', slot_id: view.slot.id }, 'moved'), true),
        button(t.back, showVisits));
    }
    if (focusAfterUpdate && !pending && section.getClientRects().length) label.focus();
    const holds = view.kind === 'hold' ? [view.hold] : (view.results || []).filter(item => item.state === 'held');
    const remaining = holds.map(deadline).filter(ms => ms > 0);
    if (remaining.length && !pending) expiryTimer = setTimeout(render, Math.min(...remaining) + 50);
    focusAfterUpdate = false;
  }

  function setView(next) {
    view = next;
    message = next.message || '';
    focusAfterUpdate = true;
    render();
  }

  async function execute(work) {
    if (pending || section.hidden) return;
    const currentSession = session;
    pending = true;
    message = 'loading';
    render();
    try {
      const next = await work();
      if (currentSession !== session) return;
      view = next;
      message = next.message || '';
      focusAfterUpdate = true;
      if (next.reminders) {
        for (const reminder of next.reminders.filter(item => !item.presented_at)) {
          api(`/api/v1/notifications/appointment-reminders/${reminder.id}/presented/`, 'POST', {}).catch(() => {});
        }
      }
    } catch (error) {
      if (currentSession === session) message = error.message === '409' ? 'conflict' : 'error';
    } finally {
      if (currentSession === session) {
        pending = false;
        render();
        const next = requestedView;
        requestedView = undefined;
        if (next && section.getClientRects().length) next();
      }
    }
  }

  async function getVisits() {
    const { results } = await api('/api/v1/appointments/');
    const reminders = await api('/api/v1/notifications/appointment-reminders/').catch(() => ({ results: [] }));
    return { kind: 'visits', results, reminders: reminders.results };
  }

  function showVisits() { return execute(getVisits); }
  function showDoctors() {
    return execute(async () => {
      const query = district ? '?' + new URLSearchParams({ district }) : '';
      const { results } = await api('/api/v1/doctors' + query);
      return { kind: 'doctors', results };
    });
  }

  function loadSlots(doctor, visit) {
    return execute(async () => {
      const { results } = await api(`/api/v1/doctors/${doctor.id}/slots/`);
      return { kind: 'slots', doctor, visit, results };
    });
  }

  function changeVisit(visit, change, outcome) {
    return execute(async () => {
      await api(`/api/v1/appointments/${visit.id}/`, 'PATCH', change);
      return { ...await getVisits(), message: outcome };
    });
  }

  function chooseSlot(slot, visit) {
    if (visit) return setView({ kind: 'move', slot, visit });
    return execute(async () => ({
      kind: 'hold', hold: await api(`/api/v1/slots/${slot.id}/hold/`, 'POST', {}),
    }));
  }

  function open(show, focus) {
    section.hidden = false;
    if (focus) title.focus();
    if (pending) requestedView = show;
    else return show();
  }
  return {
    open({ focus = true } = {}) { return open(showDoctors, focus); },
    openVisits({ focus = true } = {}) { return open(showVisits, focus); },
    close() {
      session++;
      pending = false;
      requestedView = undefined;
      district = '';
      section.hidden = true;
      view = undefined;
      message = '';
      render();
    },
    translate: render,
  };
}
