import React, { useId, useState } from 'react';
import { hourlyPoints } from './air-pollutants.js';
import './environment-history.css';

const hour = 3_600_000;
const copy = {
  ru: {
    hour: 'Прошедший час', source: 'Модельная история · {source} · время Ташкента', missing: 'За этот час нет данных.',
    air: 'Концентрация мелких частиц по оценке модели',
    temperature: 'Ощущаемая температура по оценке модели',
    precipitation: 'Количество осадков за этот час по оценке модели',
    uv: 'УФ-индекс в начале этого часа по оценке модели',
    higher: 'Выше, чем часом ранее.', lower: 'Ниже, чем часом ранее.', same: 'Как и часом ранее.',
    airNote: 'PM2.5 может раздражать дыхательные пути, особенно у людей с астмой.',
  },
  'uz-Latn': {
    hour: 'O‘tgan soat', source: 'Model tarixi · {source} · Toshkent vaqti', missing: 'Bu soat uchun ma’lumot yo‘q.',
    air: 'Model baholagan mayda zarrachalar konsentratsiyasi',
    temperature: 'Model baholagan his etiladigan harorat',
    precipitation: 'Model baholagan bir soatlik yog‘in miqdori',
    uv: 'Model baholagan soat boshidagi UV indeksi',
    higher: 'Avvalgi soatdan yuqori.', lower: 'Avvalgi soatdan past.', same: 'Avvalgi soat bilan bir xil.',
    airNote: 'PM2.5 nafas yo‘llarini bezovta qilishi mumkin, ayniqsa astmasi bor odamlarda.',
  },
  'uz-Cyrl': {
    hour: 'Ўтган соат', source: 'Модель тарихи · {source} · Тошкент вақти', missing: 'Бу соат учун маълумот йўқ.',
    air: 'Модель баҳолаган майда заррачалар концентрацияси',
    temperature: 'Модель баҳолаган ҳис этиладиган ҳарорат',
    precipitation: 'Модель баҳолаган бир соатлик ёғин миқдори',
    uv: 'Модель баҳолаган соат бошидаги UV индекси',
    higher: 'Аввалги соатдан юқори.', lower: 'Аввалги соатдан паст.', same: 'Аввалги соат билан бир хил.',
    airNote: 'PM2.5 нафас йўлларини безовта қилиши мумкин, айниқса астмаси бор одамларда.',
  },
  en: {
    hour: 'Completed hour', source: 'Model history · {source} · Tashkent time', missing: 'No data for this hour.',
    air: 'Fine particle concentration estimated by the model',
    temperature: 'Feels-like temperature estimated by the model',
    precipitation: 'Precipitation total for this hour estimated by the model',
    uv: 'UV index at the start of this hour estimated by the model',
    higher: 'Higher than the previous hour.', lower: 'Lower than the previous hour.', same: 'Same as the previous hour.',
    airNote: 'PM2.5 can irritate the airways, especially in people with asthma.',
  },
};

const metrics = {
  air: { field: 'pm2_5', unit: 'µg/m³', digits: 1 },
  temperature: { field: 'apparent_temperature', unit: '°C', digits: 1 },
  precipitation: { field: 'precipitation', unit: 'mm', digits: 2 },
  uv: { field: 'uv_index', unit: '', digits: 2 },
};

export function EnvironmentHourHistory({ locale, hourly, reference, metric }) {
  const id = useId();
  const [choice, setChoice] = useState(null);
  const t = copy[locale] ?? copy.ru;
  const { field, unit, digits } = metrics[metric];
  const lastBoundary = Math.floor(reference / hour) * hour;
  // Open-Meteo precipitation is the preceding hour's sum. The other model
  // fields use the start timestamp of the displayed interval.
  const offset = metric === 'precipitation' ? hour : 0;
  const points = hourlyPoints(hourly, lastBoundary - hour + offset, 25, 'past', field) ?? [];
  const selected = points.findIndex((point, index) => index > 0 && point.time === choice);
  const index = selected > 0 ? selected : points.length - 1;
  const current = points[index];
  const previous = points[index - 1];
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: digits });
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Tashkent' });
  const rounded = value => value === null ? null : Math.round(value * 10 ** digits) / 10 ** digits;
  const value = rounded(current?.value ?? null);
  const before = rounded(previous?.value ?? null);
  const trend = value === null || before === null ? '' : value > before ? t.higher : value < before ? t.lower : t.same;
  const source = metric === 'air' ? 'CAMS / Open-Meteo' : 'Open-Meteo';

  if (!current) return null;
  return <div className="environment-hour-history">
    <label htmlFor={id}>{t.hour}</label>
    <select id={id} value={current.time} aria-describedby={id + '-source'} onChange={event => setChoice(Number(event.target.value))}>
      {points.slice(1).reverse().map(point => <option key={point.time} value={point.time}>
        {date.formatRange(point.time - offset, point.time - offset + hour)}
      </option>)}
    </select>
    <p id={id + '-source'}>{t.source.replace('{source}', source)}</p>
    <p role="status">
      {value === null ? t.missing : <>{t[metric]} <strong>{number.format(value)}{unit && ' ' + unit}</strong>. {trend}</>}
    </p>
    {metric === 'air' && value !== null && <p>{t.airNote} <a className="text-link" href="https://www.epa.gov/pm-pollution/health-and-environmental-effects-particulate-matter-pm">US EPA</a></p>}
  </div>;
}
