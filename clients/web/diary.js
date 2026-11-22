"use strict";

const byId = (id) => document.getElementById(id);
const lang = document.documentElement.lang;
const localeIndex = ["ru", "uz-Latn", "uz-Cyrl"].indexOf(lang);
const copy = JSON.parse(byId("copy").textContent);
const extraCopy = {
  demoHint: ["Используйте только вымышленные значения.", "Faqat o‘ylab topilgan qiymatlarni kiriting.", "Фақат ўйлаб топилган қийматларни киритинг."],
  formHint: ["Введите вымышленные значения давления.", "Sinov uchun bosim qiymatlarini kiriting.", "Синов учун босим қийматларини киритинг."],
  latest: ["Последнее давление", "Oxirgi qon bosimi", "Охирги қон босими"],
  noLatest: ["За последние 90 дней измерений нет.", "Oxirgi 90 kunda o‘lchov yo‘q.", "Охирги 90 кунда ўлчов йўқ."],
  savedOutside: ["Измерение сохранено. Оно старше 90 дней и не входит в показанную историю.", "O‘lchov saqlandi. U 90 kundan eski va ko‘rsatilgan tarixga kirmaydi.", "Ўлчов сақланди. У 90 кундан эски ва кўрсатилган тарихга кирмайди."],
  measuredDate: ["Дата измерения", "O‘lchov sanasi", "Ўлчов санаси"],
  measuredAt: ["Время измерения (Ташкент)", "O‘lchov vaqti (Toshkent)", "Ўлчов вақти (Тошкент)"],
  dateHint: ["Например, 21.11.2026. По умолчанию сегодня.", "Masalan, 21.11.2026. Bo‘sh qoldirsangiz, bugungi sana olinadi.", "Масалан, 21.11.2026. Бўш қолдирсангиз, бугунги сана олинади."],
  timeHint: ["Например, 08:10. Для записи на сейчас оставьте дату и время пустыми.", "Masalan, 08:10. Hozirgi vaqt uchun sana va vaqtni bo‘sh qoldiring.", "Масалан, 08:10. Ҳозирги вақт учун сана ва вақтни бўш қолдиринг."],
  optional: ["(необязательно)", "(ixtiyoriy)", "(ихтиёрий)"],
  close: ["Закрыть форму", "Shaklni yopish", "Шаклни ёпиш"],
  checkFields: ["Проверьте поля", "Maydonlarni tekshiring", "Майдонларни текширинг"],
  wholeNumber: ["Введите целое число от 1 до 32 767.", "1 dan 32 767 gacha butun son kiriting.", "1 дан 32 767 гача бутун сон киритинг."],
  invalidDate: ["Введите дату в формате ДД.ММ.ГГГГ.", "Sanani KK.OO.YYYY shaklida kiriting.", "Санани КК.ОО.ЙЙЙЙ шаклида киритинг."],
  invalidTime: ["Введите время в формате ЧЧ:ММ, без будущих значений.", "Vaqtni SS:DD shaklida kiriting. Kelajak vaqtini tanlamang.", "Вақтни СС:ДД шаклида киритинг. Келажак вақтини танламанг."],
  reviewTitle: ["Проверьте измерение", "O‘lchovni tekshiring", "Ўлчовни текширинг"],
  loading: ["Загрузка…", "Yuklanmoqda…", "Юкланмоқда…"],
  saving: ["Сохраняем измерение…", "O‘lchov saqlanmoqda…", "Ўлчов сақланмоқда…"],
  offline: ["Нет сети.", "Internet aloqasi yo‘q.", "Интернет алоқаси йўқ."],
  offlineRead: ["Нет сети. Данные недоступны.", "Internet aloqasi yo‘q. Ma’lumotni yuklab bo‘lmaydi.", "Интернет алоқаси йўқ. Маълумотни юклаб бўлмайди."],
  offlineWrite: ["Нет сети. Измерение не сохранено. Повторите сохранение после подключения.", "Internet aloqasi yo‘q. O‘lchov saqlanmadi. Aloqa tiklangach yana saqlang.", "Интернет алоқаси йўқ. Ўлчов сақланмади. Алоқа тиклангач яна сақланг."],
  uncertain: ["Сервер не подтвердил сохранение. Повторите отправку этой записи. Если она уже сохранена, дубликат не появится.", "Server saqlashni tasdiqlamadi. Shu yozuvni qayta yuboring. Avval saqlangan bo‘lsa, takroriy yozuv yaratilmaydi.", "Сервер сақлашни тасдиқламади. Шу ёзувни қайта юборинг. Аввал сақланган бўлса, такрорий ёзув яратилмайди."],
  retrySave: ["Повторить отправку", "Qayta yuborish", "Қайта юбориш"],
  retry: ["Повторить загрузку", "Qayta yuklash", "Қайта юклаш"],
  rejected: ["Измерение не сохранено. Проверьте введённые значения.", "O‘lchov saqlanmadi. Kiritilgan qiymatlarni tekshiring.", "Ўлчов сақланмади. Киритилган қийматларни текширинг."],
  conflict: ["Запрос отклонён. Проверьте историю перед повторным вводом измерения.", "So‘rov rad etildi. O‘lchovni qayta kiritishdan avval tarixni tekshiring.", "Сўров рад этилди. Ўлчовни қайта киритишдан аввал тарихни текширинг."],
  expired: ["Сессия завершилась. Откройте дневник снова.", "Seans tugadi. Kundalikni qayta oching.", "Сеанс тугади. Кундаликни қайта очинг."],
  forbidden: ["Доступ к данным ограничен.", "Ma’lumotlarga kirish cheklangan.", "Маълумотларга кириш чекланган."],
  reload: ["Открыть дневник снова", "Kundalikni qayta ochish", "Кундаликни қайта очиш"],
  dateZone: ["время Ташкента", "Toshkent vaqti", "Тошкент вақти"],
  pressureUnit: ["мм рт. ст.", "mm sim. ust.", "мм сим. уст."],
  pulseUnit: ["уд/мин", "urish/min", "уриш/мин"],
  pulseName: ["Пульс", "Puls", "Пульс"],
  synthetic: ["Синтетическое наблюдение PM2.5", "PM2.5 sun’iy kuzatuvi", "PM2.5 сунъий кузатуви"],
  dataSource: ["Источник", "Manba", "Манба"],
  fixture: ["Демонстрационный набор данных", "Demo ma’lumotlar to‘plami", "Демо маълумотлар тўплами"],
  station: ["Станция", "Stansiya", "Станция"],
  demoStation: ["Демостанция", "Demo stansiya", "Демо станция"],
  avg: ["Период усреднения", "O‘rtachalash davri", "Ўртачалаш даври"],
  minutes: ["мин", "daq", "дақ"],
  observed: ["Время наблюдения", "Kuzatuv vaqti", "Кузатув вақти"],
  airEmpty: ["Наблюдений пока нет.", "Hozircha kuzatuv yo‘q.", "Ҳозирча кузатув йўқ."],
  fresh: ["Наблюдение свежее", "Kuzatuv yangi", "Кузатув янги"],
  stale: ["Наблюдение устарело", "Kuzatuv eskirgan", "Кузатув эскирган"],
};
for (const [key, translations] of Object.entries(extraCopy)) copy[key] = translations[localeIndex];
for (const element of document.querySelectorAll("[data-copy]")) element.textContent = copy[element.dataset.copy];

const dateFormat = new Intl.DateTimeFormat(lang, {
  dateStyle: "short", timeStyle: "short", timeZone: "Asia/Tashkent",
});
const offsetFormat = new Intl.DateTimeFormat("en", {
  timeZone: "Asia/Tashkent", timeZoneName: "longOffset",
});
const tashkentDateFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Tashkent", year: "numeric", month: "2-digit", day: "2-digit",
});
const numbers = new Intl.NumberFormat(lang, {maximumFractionDigits: 1});
const measurements = "/api/v1/health/measurements/";
const trends = "/api/v1/health/trends/";
const day = 24 * 60 * 60 * 1000;
const fieldIds = ["sys", "dia", "pulse", "measured-date", "measured-at"];
const offline = () => !navigator.onLine;

async function api(path, payload) {
  const options = {
    cache: "no-store", credentials: "same-origin", redirect: "error",
    signal: AbortSignal.timeout(12000),
  };
  if (payload !== undefined) {
    const token = document.cookie.split("; ").find((part) => part.startsWith("csrftoken="));
    options.method = "POST";
    options.headers = {"Content-Type": "application/json", "X-CSRFToken": token?.slice(10) || ""};
    options.body = JSON.stringify(payload);
  }
  const response = await fetch(path, options);
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) throw Object.assign(new Error(), {status: response.status, data});
  return data;
}

function setLarge(enabled) {
  document.body.classList.toggle("large", enabled);
  byId("large").setAttribute("aria-pressed", String(enabled));
}

try { setLarge(localStorage.getItem("hayot-text") === "large"); } catch { /* Storage is optional. */ }
byId("large").onclick = () => {
  const enabled = !document.body.classList.contains("large");
  setLarge(enabled);
  try { localStorage.setItem("hayot-text", enabled ? "large" : "normal"); } catch { /* Page state is enough. */ }
};
byId("language").onchange = (event) => location.assign("?lang=" + event.target.value);

function updateNetwork() {
  byId("network").textContent = offline() ? copy.offline : "";
  byId("network").hidden = !offline();
}

function accessError(error) {
  if (error.status === 401) {
    byId("session-status").textContent = copy.expired;
    byId("session-status").hidden = false;
    byId("return-to-login").hidden = false;
    return copy.expired;
  }
  if (error.status === 403) return copy.forbidden;
  return null;
}

function readError(error) {
  return accessError(error) || (offline() ? copy.offlineRead : copy.error);
}

function dateText(instant) {
  return dateFormat.format(new Date(instant)) + " · " + copy.dateZone;
}

function tashkentInstant(wallTime) {
  const offsetAt = (instant) => offsetFormat.formatToParts(instant)
    .find((part) => part.type === "timeZoneName").value.slice(3) || "Z";
  const asUtc = Date.parse(wallTime + "Z");
  if (!Number.isFinite(asUtc) || !new Date(asUtc).toISOString().startsWith(wallTime)) return new Date(NaN);
  for (const sample of [asUtc, asUtc - day, asUtc + day]) {
    const offset = offsetAt(sample);
    const instant = new Date(wallTime + offset);
    if (Number.isFinite(+instant) && offsetAt(instant) === offset) return instant;
  }
  return new Date(NaN);
}

function readingText(entry) {
  return entry.systolic + "/" + entry.diastolic;
}

function element(tag, value, className) {
  const node = document.createElement(tag);
  node.textContent = value;
  if (className) node.className = className;
  return node;
}

function entryContent(entry, latest = false) {
  const value = element(latest ? "p" : "strong", readingText(entry), latest ? "reading" : "numeric");
  value.append(" ", element("span", copy.pressureUnit, "unit"));
  const timestamp = element("time", dateText(entry.measured_at));
  timestamp.dateTime = entry.measured_at;
  const quality = entry.quality === "user_reconfirmed" ? copy.checked : copy.reported;
  const metadata = element("small", "", "muted");
  metadata.append(timestamp, " · " + copy.source + " · " + quality);
  const content = [value];
  if (entry.pulse != null) {
    content.push(element("p", copy.pulseName + " " + entry.pulse + " " + copy.pulseUnit, "numeric"));
  }
  return [...content, metadata];
}

let historyVersion = 0;
let latestVersion = 0;
let nextPage = null;
let airVersion = 0;
let staleTimer;

function viewStatus(view, message, tone = "muted") {
  const status = byId(view + "-status");
  status.textContent = message;
  status.className = tone;
}

function busy(view, value) {
  byId(view + "-data").setAttribute("aria-busy", String(value));
}

function query(period) {
  return trends + "?type=blood_pressure&period=" + period;
}

function nextCursor(next) {
  if (!next) return null;
  const url = new URL(next, location.origin);
  return url.origin === location.origin && url.pathname === trends ? url.pathname + url.search : null;
}

async function showHistory(append = false) {
  const version = ++historyVersion;
  const list = byId("history");
  const more = byId("more");
  const retry = byId("retry-history");
  const trigger = document.activeElement;
  const path = append ? nextPage : query(byId("period").value);
  if (!path) return;
  if (!append) {
    nextPage = null;
    list.replaceChildren();
  }
  busy("history", true);
  more.setAttribute("aria-disabled", "true");
  retry.setAttribute("aria-disabled", "true");
  viewStatus("history", copy.loading);
  try {
    const data = await api(path);
    if (version !== historyVersion) return;
    const rows = data.results.map((entry) => {
      const row = document.createElement("li");
      row.append(...entryContent(entry));
      return row;
    });
    list.append(...rows);
    nextPage = nextCursor(data.next);
    viewStatus("history", list.children.length ? "" : copy.empty);
    if (document.activeElement === retry) byId("history-title").focus();
    retry.hidden = true;
    if (append && document.activeElement === trigger && rows.length) {
      rows[0].tabIndex = -1;
      rows[0].focus();
    }
  } catch (error) {
    if (version !== historyVersion) return;
    const access = error.status === 401 || error.status === 403;
    if (access || offline()) {
      list.replaceChildren();
      nextPage = null;
    }
    retry.hidden = access;
    viewStatus("history", readError(error), "message " + (offline() ? "warning" : "error"));
  } finally {
    if (version === historyVersion) {
      busy("history", false);
      retry.removeAttribute("aria-disabled");
      more.removeAttribute("aria-disabled");
      if (nextPage === null && document.activeElement === more) byId("history-title").focus();
      more.hidden = nextPage === null;
    }
  }
}

async function showLatest() {
  const version = ++latestVersion;
  const reading = byId("latest-reading");
  const retry = byId("retry-latest");
  busy("latest", true);
  reading.hidden = true;
  retry.setAttribute("aria-disabled", "true");
  viewStatus("latest", copy.loading);
  try {
    const data = await api(query(90));
    if (version !== latestVersion) return;
    const entry = data.results[0];
    reading.replaceChildren(...(entry ? entryContent(entry, true) : []));
    reading.hidden = !entry;
    viewStatus("latest", entry ? "" : copy.noLatest);
    if (document.activeElement === retry) byId("latest-title").focus();
    retry.hidden = true;
  } catch (error) {
    if (version !== latestVersion) return;
    reading.replaceChildren();
    retry.hidden = error.status === 401 || error.status === 403;
    viewStatus("latest", readError(error), "message " + (offline() ? "warning" : "error"));
  } finally {
    if (version === latestVersion) {
      busy("latest", false);
      retry.removeAttribute("aria-disabled");
    }
  }
}

async function showAir() {
  const version = ++airVersion;
  const reading = byId("air-reading");
  const retry = byId("retry-air");
  clearTimeout(staleTimer);
  busy("air", true);
  reading.hidden = true;
  retry.setAttribute("aria-disabled", "true");
  viewStatus("air", copy.loading);
  try {
    const data = await api("/api/v1/air/current");
    if (version !== airVersion) return;
    const observation = data.observation;
    if (!observation || data.freshness === "unavailable") {
      viewStatus("air", copy.airEmpty);
    } else {
      const observed = Date.parse(observation.observed_at);
      const markStale = () => viewStatus("air", copy.stale, "message warning");
      byId("pm").textContent = numbers.format(Number(observation.value));
      byId("pm-unit").textContent = observation.unit;
      byId("air-avg").textContent = observation.averaging_minutes + " " + copy.minutes;
      byId("air-source").textContent = observation.source === "synthetic-fixture" ? copy.fixture : observation.source;
      byId("air-station").textContent = observation.station === "demo-station" ? copy.demoStation : observation.station;
      byId("air-time").dateTime = observation.observed_at;
      byId("air-time").textContent = dateText(observation.observed_at);
      reading.hidden = false;
      const remaining = observed + 90 * 60 * 1000 - Date.now();
      if (data.freshness === "fresh" && remaining > 0) {
        viewStatus("air", copy.fresh);
        staleTimer = setTimeout(markStale, remaining);
      } else {
        markStale();
      }
    }
    if (document.activeElement === retry) byId("air-title").focus();
    retry.hidden = true;
  } catch (error) {
    if (version !== airVersion) return;
    retry.hidden = error.status === 401 || error.status === 403;
    viewStatus("air", readError(error), "message " + (offline() ? "warning" : "error"));
  } finally {
    if (version === airVersion) {
      busy("air", false);
      retry.removeAttribute("aria-disabled");
    }
  }
}

function displayErrors(errors, focus = true) {
  const links = [];
  for (const id of fieldIds) {
    const input = byId(id);
    byId(id + "-error").textContent = errors[id] || "";
    if (errors[id]) {
      input.setAttribute("aria-invalid", "true");
      const link = element("a", input.labels[0].textContent.trim() + " — " + errors[id]);
      link.href = "#" + id;
      link.onclick = (event) => { event.preventDefault(); input.focus(); };
      const item = document.createElement("li");
      item.append(link);
      links.push(item);
    } else {
      input.removeAttribute("aria-invalid");
    }
  }
  byId("field-links").replaceChildren(...links);
  byId("field-summary").hidden = !links.length;
  if (focus && links.length) byId("field-summary").focus();
}

function formValues() {
  const values = {};
  const errors = {};
  for (const [id, name] of [["sys", "systolic"], ["dia", "diastolic"], ["pulse", "pulse"]]) {
    const value = byId(id).value.trim();
    if (!value && id === "pulse") continue;
    if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 32767) {
      errors[id] = copy.wholeNumber;
    } else {
      values[name] = Number(value);
    }
  }
  const date = byId("measured-date").value.trim();
  const time = byId("measured-at").value.trim();
  let measured = new Date();
  if (date || time) {
    const dateParts = date || tashkentDateFormat.format(measured).replaceAll("/", ".");
    const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(dateParts);
    const isoDate = match && match.slice(1).reverse().join("-");
    if (!isoDate || match[3] === "0000" || !Number.isFinite(+tashkentInstant(isoDate + "T12:00"))) {
      errors["measured-date"] = copy.invalidDate;
    }
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      errors["measured-at"] = copy.invalidTime;
    } else if (isoDate && !errors["measured-date"]) {
      measured = tashkentInstant(isoDate + "T" + time);
      if (!Number.isFinite(+measured) || measured > Date.now()) errors["measured-at"] = copy.invalidTime;
    }
  }
  displayErrors(errors);
  return Object.keys(errors).length ? null : {...values, measured_at: measured.toISOString()};
}

function bindMeasurement() {
  const form = byId("measurement");
  const add = byId("add");
  const save = byId("save");
  const confirm = byId("confirm");
  const close = byId("close-entry");
  const status = byId("save-status");
  let draft;
  let reviewing = false;
  let sending = false;
  let uncertain = false;

  function setEntry(open) {
    byId("entry").hidden = !open;
    add.classList.toggle("primary", !open);
    add.setAttribute("aria-expanded", String(open));
    (open ? byId("entry-title") : add).focus();
  }

  function feedback(text, tone = "") {
    status.textContent = text;
    status.dataset.tone = tone;
  }

  function updateActions() {
    byId("review").hidden = !reviewing;
    save.hidden = reviewing;
    confirm.hidden = !reviewing;
    for (const button of [save, confirm, close]) button.setAttribute("aria-disabled", String(sending));
    save.textContent = uncertain ? copy.retrySave : copy.save;
    confirm.textContent = uncertain ? copy.retrySave : copy.confirm;
    for (const input of form.querySelectorAll("input")) input.readOnly = sending || uncertain;
    save.setAttribute("aria-describedby", "save-status");
    confirm.setAttribute("aria-describedby", "review-values save-status");
  }

  add.onclick = () => setEntry(true);
  close.onclick = () => { if (!sending) setEntry(false); };
  form.oninput = (event) => {
    draft = undefined;
    reviewing = false;
    const remaining = Object.fromEntries(fieldIds
      .filter((id) => id !== event.target.id)
      .map((id) => [id, byId(id + "-error").textContent]));
    displayErrors(remaining, false);
    feedback("");
    updateActions();
  };

  async function submit(explicitConfirmation) {
    if (sending || (reviewing && !explicitConfirmation)) return;
    if (!draft) {
      const values = formValues();
      if (!values) return;
      draft = {...values, client_id: crypto.randomUUID(), type: "blood_pressure", unit: "mmHg", confirmed: false};
    }
    if (offline()) {
      feedback(uncertain ? copy.uncertain : copy.offlineWrite, "warning");
      return;
    }
    if (explicitConfirmation) draft.confirmed = true;
    sending = true;
    feedback(copy.saving);
    updateActions();
    try {
      const entry = await api(measurements, draft);
      const age = (Date.now() - Date.parse(entry.measured_at)) / day;
      draft = undefined;
      uncertain = false;
      reviewing = false;
      form.reset();
      feedback("");
      byId("entry").hidden = true;
      add.classList.add("primary");
      add.setAttribute("aria-expanded", "false");
      const period = byId("period");
      if (age >= Number(period.value)) period.value = age < 30 ? "30" : "90";
      byId("saved").textContent = age >= 90 ? copy.savedOutside : copy.saved;
      byId("history-title").focus();
      await Promise.all([showLatest(), showHistory()]);
    } catch (error) {
      const errors = error.data?.errors;
      if (error.status === 400 && errors?.confirmed) {
        uncertain = false;
        reviewing = true;
        byId("review-values").textContent = readingText(draft) + " " + copy.pressureUnit
          + (draft.pulse ? " · " + copy.pulseName + " " + draft.pulse + " " + copy.pulseUnit : "");
        feedback("");
        updateActions();
        byId("review").focus();
      } else if (error.status >= 400 && error.status < 500 && error.status !== 408 && !uncertain) {
        const access = accessError(error);
        feedback(access || (error.status === 409 ? copy.conflict : copy.rejected), "error");
        displayErrors({
          ...(errors?.systolic && {sys: copy.wholeNumber}),
          ...(errors?.diastolic && {dia: copy.wholeNumber}),
          ...(errors?.pulse && {pulse: copy.wholeNumber}),
          ...(errors?.measured_at && {"measured-at": copy.invalidTime}),
        });
        reviewing = false;
        draft = undefined;
        if (document.activeElement === confirm) {
          updateActions();
          save.focus();
        }
      } else {
        uncertain = true;
        accessError(error);
        feedback(copy.uncertain, "warning");
      }
    } finally {
      sending = false;
      updateActions();
    }
  }

  form.onsubmit = (event) => {
    event.preventDefault();
    if (event.submitter === save) void submit(false);
  };
  confirm.onclick = () => submit(true);
  addEventListener("beforeunload", (event) => {
    if (!uncertain && !sending) return;
    event.preventDefault();
    event.returnValue = "";
  });
}

function bindRetry(id, handler) {
  byId(id).onclick = (event) => {
    if (event.currentTarget.getAttribute("aria-disabled") !== "true") void handler();
  };
}

updateNetwork();
if (byId("start")) {
  const start = byId("start");
  start.onclick = async () => {
    if (start.getAttribute("aria-disabled") === "true") return;
    start.setAttribute("aria-disabled", "true");
    byId("login-status").textContent = copy.loading;
    try {
      await api("/api/v1/demo/session/", {});
      location.reload();
    } catch (error) {
      start.removeAttribute("aria-disabled");
      byId("login-status").textContent = readError(error);
    }
  };
  addEventListener("offline", updateNetwork);
  addEventListener("online", updateNetwork);
} else {
  bindMeasurement();
  bindRetry("more", () => showHistory(true));
  bindRetry("retry-history", () => showHistory());
  bindRetry("retry-latest", showLatest);
  bindRetry("retry-air", showAir);
  byId("period").onchange = () => {
    byId("saved").textContent = "";
    void showHistory();
  };
  function refresh() {
    updateNetwork();
    if (offline()) {
      historyVersion++;
      latestVersion++;
      airVersion++;
      clearTimeout(staleTimer);
      nextPage = null;
      byId("more").hidden = true;
      byId("history").replaceChildren();
      for (const name of ["latest", "air"]) byId(name + "-reading").hidden = true;
      for (const name of ["history", "latest", "air"]) {
        const retry = byId("retry-" + name);
        retry.hidden = true;
        retry.removeAttribute("aria-disabled");
        busy(name, false);
        viewStatus(name, copy.offlineRead, "message warning");
      }
      return;
    }
    void showLatest();
    void showAir();
    void showHistory();
  }
  addEventListener("offline", refresh);
  addEventListener("online", refresh);
  refresh();
}
