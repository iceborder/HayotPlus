import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { districtLabelColumn, districts } from './districts.js';
import { OverviewIcon } from './home-overview-charts.jsx';
import { pageHref } from './routes.js';
import { homePolishCopy } from './home-polish-copy.js';
import { readAlertLedger, selectForegroundAlert, writeAlertLedger } from './home-broadcast-alerts.js';

const districtKey = 'hayot-overview-district';
const profileIds = ['child', 'asthma', 'pregnant', 'senior'];
const shortcuts = [
  ['air', '/air', 'air'],
  ['warnings', '/alerts', 'warning'],
  ['appointments', '/appointments', 'calendar'],
];

export function useDistrictPreference() {
  const [district, setDistrict] = useState(() => {
    try {
      const value = localStorage.getItem(districtKey);
      return districts.some(([id]) => id === value) ? value : '';
    } catch {
      return '';
    }
  });
  function select(value) {
    if (value && !districts.some(([id]) => id === value)) return;
    setDistrict(value);
    try { localStorage.setItem(districtKey, value); } catch { /* Use the choice until this page is closed. */ }
  }
  return [district, select];
}

export function OverviewDistrict({ locale, district, onDistrict }) {
  const t = homePolishCopy[locale] ?? homePolishCopy.ru;
  return (
    <>
      <label className="overview-district">
        <span>{t.district}</span>
        <select value={district} onChange={event => onDistrict(event.target.value)} aria-describedby="overview-city-data">
          <option value="">{t.chooseDistrict}</option>
          {districts.map(row => <option key={row[0]} value={row[0]}>{row[districtLabelColumn(locale)]}</option>)}
        </select>
      </label>
      <p id="overview-city-data" className="overview-city-data">{t.cityData}</p>
    </>
  );
}

export function HealthProfile({ locale, profiles, onProfiles }) {
  const t = homePolishCopy[locale] ?? homePolishCopy.ru;
  return (
    <details className="overview-health">
      <summary>{t.health}</summary>
      <p>{t.profileHint}</p>
      <div role="group" aria-label={t.health}>
        {profileIds.map((id, index) => (
          <label className="check-label" key={id}>
            <input type="checkbox" checked={profiles.includes(id)} onChange={event => {
              const checked = event.target.checked;
              onProfiles(value => checked ? [...value, id] : value.filter(profile => profile !== id));
            }} />
            {t.profiles[index]}
          </label>
        ))}
      </div>
    </details>
  );
}

export function HomeShortcuts({ locale }) {
  const t = homePolishCopy[locale] ?? homePolishCopy.ru;
  return (
    <section className="home-shortcuts wrap">
      <nav className="home-shortcut-grid" id="quick-links" aria-label={t.browse}>
        {shortcuts.map(([key, route, icon]) => (
          <a className="home-shortcut" key={key} href={pageHref(route)} id={key === 'appointments' ? 'quick-visits' : undefined}>
            <OverviewIcon name={icon} className="home-shortcut-icon" />
            <span className="home-shortcut-copy"><strong>{t[key][0]}</strong><span>{t[key][1]}</span></span>
            <span className="home-shortcut-arrow" aria-hidden="true">{t.open}<OverviewIcon name="arrow" /></span>
          </a>
        ))}
      </nav>
    </section>
  );
}

export function useApprovedNotifications({ active, session, alerts, now, locale }) {
  const t = homePolishCopy[locale] ?? homePolishCopy.ru;
  const [enabled, setEnabled] = useState(false);
  const [status, setStatus] = useState('');
  const memory = useRef(null);
  const signedIn = useRef(session);

  useLayoutEffect(() => {
    signedIn.current = session;
    if (!session) {
      setEnabled(false);
      setStatus('');
    }
  }, [session]);

  useEffect(() => {
    if (!enabled || !active || !session || !alerts?.length) return;
    let cancelled = false;
    const deliver = () => {
      if (cancelled || !globalThis.Notification || Notification.permission !== 'granted') return;
      const stored = readAlertLedger();
      let ledger = stored ?? memory.current;
      if (stored && memory.current?.day >= stored.day) {
        const storedIds = Array.isArray(stored.delivered) ? stored.delivered : [];
        ledger = memory.current.day === stored.day
          ? { day: stored.day, delivered: [...new Set([...storedIds, ...memory.current.delivered])] }
          : memory.current;
      }
      const update = selectForegroundAlert(alerts, now, ledger);
      if (!update) return;
      try {
        const notice = new Notification(t.notification, {
          body: update.alert.original_text, tag: 'hayot-broadcast-' + update.alert.id, lang: locale,
        });
        notice.onclick = () => { window.focus(); window.location.assign(pageHref('/alerts')); };
        memory.current = update.nextLedger;
        writeAlertLedger(update.nextLedger);
      } catch {
        setStatus('deliveryError');
      }
    };
    if (navigator.locks?.request) navigator.locks.request('hayot-broadcast-notifications', deliver).catch(() => {});
    else deliver();
    return () => { cancelled = true; };
  }, [active, session, alerts, now, locale, enabled, t.notification]);

  async function toggle() {
    if (enabled) {
      setEnabled(false);
      setStatus('');
      return;
    }
    if (!session) return;
    if (!globalThis.isSecureContext || typeof globalThis.Notification?.requestPermission !== 'function') {
      setStatus('unavailable');
      return;
    }
    setStatus('asking');
    try {
      const permission = await Notification.requestPermission();
      if (!signedIn.current) return;
      setEnabled(permission === 'granted');
      setStatus(permission === 'granted' ? 'enabled' : permission === 'denied' ? 'blocked' : '');
    } catch {
      if (signedIn.current) setStatus('unavailable');
    }
  }

  return { enabled, status, toggle };
}

export function AirNotificationControls({ locale, session, notification }) {
  const t = homePolishCopy[locale] ?? homePolishCopy.ru;
  return (
    <div className="overview-notify">
      {session || notification.enabled
        ? <button type="button" className="button secondary" disabled={notification.status === 'asking'} onClick={notification.toggle}>
          {notification.enabled ? t.disable : t.enable}
        </button>
        : <a className="button secondary" href="/account">{t.enable}</a>}
      <p>{session ? t.details : t.signIn}</p>
      {notification.status && <p role="status">{t[notification.status]}</p>}
    </div>
  );
}

export function useCountedMetric(value) {
  const played = useRef(false);
  const [frame, setFrame] = useState(null);
  useLayoutEffect(() => {
    if (!Number.isFinite(value) || played.current) return;
    played.current = true;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motion.matches) return;
    const start = performance.now();
    let frameId;
    function tick(time) {
      const progress = Math.min(1, (time - start) / 600);
      setFrame(progress === 1 ? null : { target: value, value: value * (1 - (1 - progress) ** 3) });
      if (progress < 1) frameId = requestAnimationFrame(tick);
    }
    function stop() {
      cancelAnimationFrame(frameId);
      setFrame(null);
    }
    setFrame({ target: value, value: 0 });
    frameId = requestAnimationFrame(tick);
    motion.addEventListener('change', stop);
    return () => {
      cancelAnimationFrame(frameId);
      motion.removeEventListener('change', stop);
      setFrame(null);
    };
  }, [value]);
  return frame?.target === value ? frame.value : value;
}
