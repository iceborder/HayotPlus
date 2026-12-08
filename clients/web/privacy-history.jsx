import React, { useEffect, useState } from 'react';

const messages = {
  en: ['Access log', 'Show log', 'Hide log', 'Loading…', 'Log unavailable', 'No entries yet', 'More entries', 'User', 'Event', 'Section', 'Tashkent time'],
  ru: ['Журнал доступа', 'Показать журнал', 'Скрыть журнал', 'Загрузка…', 'Журнал недоступен', 'Записей пока нет', 'Следующие записи', 'Пользователь', 'Событие', 'Раздел', 'Время Ташкента'],
  'uz-Latn': ['Kirish jurnali', 'Jurnalni ko‘rsatish', 'Jurnalni yashirish', 'Yuklanmoqda…', 'Jurnal mavjud emas', 'Hozircha yozuvlar yo‘q', 'Keyingi yozuvlar', 'Foydalanuvchi', 'Hodisa', 'Bo‘lim', 'Toshkent vaqti'],
  'uz-Cyrl': ['Кириш журнали', 'Журнални кўрсатиш', 'Журнални яшириш', 'Юкланмоқда…', 'Журнал мавжуд эмас', 'Ҳозирча ёзувлар йўқ', 'Кейинги ёзувлар', 'Фойдаланувчи', 'Ҳодиса', 'Бўлим', 'Тошкент вақти'],
};

export function PrivacyHistory({ locale }) {
  const [heading, show, hide, loading, error, empty, more, actor, action, object, time] = messages[locale];
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState('');
  const [data, setData] = useState(null);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Tashkent' });

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    async function load() {
      try {
        const query = cursor ? '?' + new URLSearchParams({ cursor }) : '';
        const response = await fetch('/api/v1/audit/' + query, { signal: controller.signal, cache: 'no-store' });
        if (!response.ok) throw new Error('Audit request failed');
        const result = await response.json();
        const next = result.next ? new URL(result.next, location.origin).searchParams.get('cursor') : null;
        if (!controller.signal.aborted) setData({ entries: result.results, next });
      } catch {
        if (!controller.signal.aborted) setData({ error: true });
      }
    }
    load();
    return () => controller.abort();
  }, [open, cursor]);

  function toggle() {
    setData(null);
    setCursor('');
    setOpen(!open);
  }

  return (
    <section className="privacy-history">
      <h2>{heading}</h2>
      <button type="button" className="button secondary" aria-expanded={open} aria-controls="privacy-events" onClick={toggle}>{open ? hide : show}</button>
      <div id="privacy-events" hidden={!open}>
        <p role="status">{!data ? loading : data.error ? error : data.entries.length ? '' : empty}</p>
        {data?.entries?.length > 0 && (
          <ul className="booking-list">
            {data.entries.map(entry => (
              <li className="booking-item" key={entry.id}>
                <time dateTime={entry.at}>{time} · {date.format(new Date(entry.at))}</time>
                <span>{actor} #{entry.actor_id} · {action}: {entry.action} · {object}: {entry.object_type}</span>
              </li>
            ))}
          </ul>
        )}
        {data?.next && <button type="button" className="button secondary" onClick={() => { setCursor(data.next); setData(null); }}>{more}</button>}
      </div>
    </section>
  );
}
