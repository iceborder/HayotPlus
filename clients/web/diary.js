"use strict";
const byId = (id) => document.getElementById(id);
const copy = JSON.parse(byId("copy").textContent);
const lang = document.documentElement.lang;
const dateFormat = new Intl.DateTimeFormat(lang, {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tashkent",
});

function announce(message, focus = false) {
  byId("notice").textContent = message;
  if (focus) byId("notice").focus();
}

async function api(path, payload) {
  const options = {cache: "no-store", credentials: "same-origin"};
  if (payload !== undefined) {
    const token = document.cookie.split("; ").find((part) => part.startsWith("csrftoken="));
    options.method = "POST";
    options.headers = {"Content-Type": "application/json", "X-CSRFToken": token?.slice(10) || ""};
    options.body = JSON.stringify(payload);
  }
  const response = await fetch(path, options);
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(copy.error), {data});
  return data;
}

function largeText(enabled) {
  document.body.classList.toggle("large", enabled);
  byId("large").setAttribute("aria-pressed", String(enabled));
}
largeText(localStorage.getItem("hayot-text") === "large");
byId("large").onclick = () => {
  const enabled = !document.body.classList.contains("large");
  largeText(enabled);
  localStorage.setItem("hayot-text", enabled ? "large" : "normal");
};
byId("language").onchange = (event) => location.assign("?lang=" + event.target.value);

function entryRow(entry) {
  const item = document.createElement("li");
  const value = document.createElement("strong");
  value.textContent = entry.systolic + "/" + entry.diastolic + " " + entry.unit;
  if (entry.pulse !== null) value.textContent += " · " + entry.pulse + " " + entry.pulse_unit;
  const metadata = document.createElement("small");
  metadata.textContent = [dateFormat.format(new Date(entry.measured_at)) + " (Asia/Tashkent)",
    copy.source, entry.confirmed ? copy.checked : copy.reported].join(" · ");
  item.append(value, metadata);
  return item;
}

let nextPage = null;
let version = 0;
async function showHistory(append = false) {
  const loading = ++version;
  const path = append ? nextPage : "/api/v1/health/trends/?type=blood_pressure&period=" + byId("period").value;
  byId("more").hidden = true;
  if (!append) {
    byId("history").replaceChildren();
    byId("empty").textContent = "…";
  }
  try {
    const data = await api(path);
    if (loading !== version) return;
    byId("history").append(...data.results.map(entryRow));
    byId("empty").textContent = byId("history").children.length ? "" : copy.empty;
    nextPage = data.next;
    byId("more").hidden = !nextPage;
  } catch {
    if (loading !== version) return;
    byId("empty").textContent = copy.error;
    if (append) byId("more").hidden = false;
  }
}

async function showAir() {
  try {
    const data = await api("/api/v1/advice/digest?locale=" + lang);
    byId("digest").textContent = data.text;
    if (data.observation) {
      const obs = data.observation;
      byId("pm").textContent = obs.value + " " + obs.unit;
      byId("station").textContent = obs.source + " · " + obs.station;
    }
  } catch {
    byId("digest").textContent = copy.error;
  }
}

function bindMeasurement() {
  const form = byId("measurement");
  let pending = null;
  let confirming = false;
  function resetDraft() {
    pending = null;
    confirming = false;
    byId("review").hidden = true;
    byId("save").textContent = copy.save;
    byId("sys").removeAttribute("aria-describedby");
    byId("dia").removeAttribute("aria-describedby");
  }
  form.oninput = resetDraft;
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (byId("save").disabled) return;
    pending ??= {
      client_id: crypto.randomUUID(), type: "blood_pressure", unit: "mmHg",
      measured_at: new Date().toISOString(), systolic: +byId("sys").value, diastolic: +byId("dia").value,
      ...(byId("pulse").value && {pulse: +byId("pulse").value}),
    };
    for (const input of form.querySelectorAll("input,button")) input.disabled = true;
    try {
      await api("/api/v1/health/measurements/", {...pending, confirmed: confirming});
      form.reset();
      resetDraft();
      announce(copy.saved);
      await showHistory();
    } catch (error) {
      if (error.data?.errors?.confirmed) {
        confirming = true;
        byId("save").textContent = copy.confirm;
        byId("review").hidden = false;
        byId("sys").setAttribute("aria-describedby", "review");
        byId("dia").setAttribute("aria-describedby", "review");
        byId("review").focus();
      } else {
        announce(copy.error, true);
      }
    } finally {
      for (const input of form.querySelectorAll("input,button")) input.disabled = false;
    }
  };
}

if (byId("start")) {
  byId("start").onclick = async () => {
    byId("start").disabled = true;
    try {
      await api("/api/v1/demo/session/", {});
      location.reload();
    } catch {
      byId("start").disabled = false;
      announce(copy.error, true);
    }
  };
} else {
  bindMeasurement();
  byId("more").onclick = () => showHistory(true);
  byId("period").onchange = () => showHistory();
  showAir();
  showHistory();
}
