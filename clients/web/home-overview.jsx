import React, { useEffect, useId, useLayoutEffect, useState } from 'react';
import { homeEnvironmentMaxAgeMs, homeEnvironmentTime, loadHomeEnvironment } from './home-environment.js';
import { airHistory, outfitBand, temperatureForecast, weatherKind, WHO_PM25_DAILY } from './home-conditions.js';
import { overviewCopy } from './home-overview-copy.js';
import { AqiScale, OverviewIcon, Sparkline } from './home-overview-charts.jsx';
import { canEnableAirAlerts, stricterAdviceCategory } from './daily-advice.js';
import { AirNotificationControls, HealthProfile, OverviewDistrict, useApprovedNotifications, useCountedMetric } from './home-polish.jsx';
import './home-environment.css';

const minuteMs = 60_000;
const broadcastsUrl = '/api/v1/notifications/broadcasts/';
const sourceLinks = {
  air: 'https://open-meteo.com/en/docs/air-quality-api',
  weather: 'https://open-meteo.com/en/docs',
};
const guidelineSource = 'https://www.who.int/teams/environment-climate-change-and-health/air-quality-and-health/health-impacts/types-of-pollutants';
const camsSource = 'https://ads.atmosphere.copernicus.eu/datasets/cams-global-atmospheric-composition-forecasts';

function localDate(locale, value, options) {
  return new Intl.DateTimeFormat(locale, { timeZone: 'Asia/Tashkent', ...options }).format(new Date(value));
}

function useEnvironment(kind, active) {
  const [state, setState] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  // The route stays mounted while hidden, so hide old values before it paints again.
  useLayoutEffect(() => {
    if (!active) return;
    let cancelled = false;
    let timer;

    async function refresh() {
      // Data stale under isEnvironmentReady (for example after a hidden route)
      // shows loading; a still-fresh response stays visible during the request.
      setState(previous => isEnvironmentReady(previous, Date.now())
        ? { ...previous, refreshing: true, refreshFailed: false }
        : { status: 'loading' });
      try {
        const { data, expiresAt } = await loadHomeEnvironment(kind);
        if (cancelled) return;
        const timestamp = homeEnvironmentTime(data);
        setState({
          status: 'ready',
          data,
          // Display gate follows the strict 90-minute model boundary, not the
          // 10-minute cache deadline returned by loadHomeEnvironment.
          expiresAt: timestamp + homeEnvironmentMaxAgeMs,
          timestamp,
          refreshing: false,
          refreshFailed: false,
        });
        timer = setTimeout(refresh, Math.max(1, expiresAt - Date.now()));
      } catch {
        if (cancelled) return;
        // A failed attempt keeps the last fresh response until the strict
        // boundary; manual retry stays available and no new request loop starts.
        setState(previous => previous.status === 'ready'
          ? { ...previous, refreshing: false, refreshFailed: true }
          : { status: 'error' });
      }
    }

    refresh();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [active, attempt, kind]);

  // Strict display boundary (timestamp + 90 min) hides data even while a
  // request hangs; it survives manual retries because the timer is armed
  // from the state itself, in an effect independent of attempt.
  const displayExpiresAt = state.status === 'ready' ? state.expiresAt : null;
  useLayoutEffect(() => {
    if (!active || displayExpiresAt === null) return undefined;
    const timer = setTimeout(() => {
      setState(previous => previous.status === 'ready' ? { status: 'expired' } : previous);
    }, displayExpiresAt - Date.now());
    return () => clearTimeout(timer);
  }, [active, displayExpiresAt, state.timestamp]);

  // Manual retry only bumps the attempt: a fresh response is never cleared.
  const retry = () => setAttempt(value => value + 1);
  return [state, retry];
}


function MetricNumber({ value, counted, format }) {
  return <span className="overview-animated-number">
    <span className="overview-counted-text" aria-hidden="true">{format(counted)}</span>
    <span className="overview-metric-readable">{format(value)}</span>
  </span>;
}

function AirRows({ current, history, cautious, counted, t, format }) {
  const { aqi, values, average } = history;
  const category = aqi ? t.airCategories[aqi.category][0] : t.dailyEmpty;
  const categoryIcon = aqi?.category === 'good' ? 'check'
    : !aqi || aqi.category === 'moderate' ? 'air' : 'warning';
  const adjusted = aqi ? stricterAdviceCategory(aqi.category, cautious) : null;
  const advice = adjusted ? t.airCategories[adjusted][1] : null;

  return (
    <>
      <p className="overview-value">
        <span className="overview-metric-main"><MetricNumber value={current.pm2_5} counted={counted} format={format} /></span>
        <span className="overview-metric-side">
          <small className="overview-unit">{t.airUnit}</small>
          {aqi && <span className="overview-aqi">{t.aqi(format(aqi.index))}</span>}
        </span>
      </p>
      <p className="overview-status">
        <span className="overview-status-dot" aria-hidden="true" />
        <OverviewIcon className="overview-category-icon" name={categoryIcon} />
        {category}
      </p>
      <p className="overview-advice">{advice}</p>
      <div className="overview-viz">
        <Sparkline values={values} caption={t.airChart} unit={t.airUnit} format={format} t={t} />
        {aqi && <details className="overview-details">
          <summary>{t.details}</summary>
          <div className="overview-context">
            <AqiScale index={aqi.index} />
            <p>{t.daily(format(average))} · {t.multiple(format(average / WHO_PM25_DAILY))}</p>
            <a href={guidelineSource}>{t.guideline(format(WHO_PM25_DAILY))}</a>
          </div>
        </details>}
      </div>
    </>
  );
}

function WeatherRows({ current, hourly, now, counted, t, format }) {
  const kind = weatherKind(current.weather_code);
  const outfit = outfitBand(current.apparent_temperature);
  const feels = Number.isFinite(current.apparent_temperature);
  const wind = Number.isFinite(current.wind_speed_10m);
  const humidity = current.relative_humidity_2m;
  const precipitation = current.precipitation;

  return (
    <>
      <p className="overview-value">
        <span className="overview-metric-main"><MetricNumber value={current.temperature_2m} counted={counted} format={format} /> <small className="overview-unit">{t.temperatureUnit}</small></span>
        <OverviewIcon name={kind} className="overview-weather-icon" label={t.weatherKinds[kind]} />
      </p>
      <p className="overview-status overview-weather-details">
        <span className="overview-status-dot" aria-hidden="true" />
        <span className="overview-condition-pieces">
          {feels && <span>{t.feels} <span className="overview-keep-unit">{format(current.apparent_temperature)} {t.temperatureUnit}</span></span>}
          {wind && <span>{t.wind} <span className="overview-keep-unit">{format(current.wind_speed_10m)} {t.windUnit}</span></span>}
          {!feels && !wind && (t.weatherKinds[kind] ?? t.unavailable)}
        </span>
      </p>
      <p className="overview-advice">{outfit ? t.outfits[outfit] : t.unavailable}</p>
      <div className="overview-viz">
        <Sparkline values={temperatureForecast(hourly, now)} caption={t.weatherChart} unit={t.temperatureUnit} format={format} t={t} />
        {(Number.isFinite(humidity) || Number.isFinite(precipitation)) && <details className="overview-details">
          <summary>{t.details}</summary>
          <div className="overview-context">
            {Number.isFinite(humidity) && <p>{t.humidity(format(humidity))}</p>}
            {Number.isFinite(precipitation) && <p>{t.precipitation(format(precipitation))}</p>}
          </div>
        </details>}
      </div>
    </>
  );
}

function EnvironmentPanel({ kind, state, retry, locale, now, t, format, history, cautious }) {
  const titleId = useId();
  const air = kind === 'air';
  const title = air ? t.air : t.weather;
  const ready = isEnvironmentReady(state, now);
  const data = state.data;
  const metric = ready ? data.current[air ? 'pm2_5' : 'temperature_2m'] : null;
  const counted = useCountedMetric(metric);
  const minutes = Math.max(0, Math.floor((now - state.timestamp) / minuteMs));
  const updated = ready ? t.updated(localDate(locale, state.timestamp, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })) : null;
  const announcement = ready
    ? [`${format(metric)} ${air ? t.airUnit : t.temperatureUnit}`, air && history?.aqi && t.airCategories[history.aqi.category][0], updated,
      state.refreshing && t.refreshOngoing, state.refreshFailed && t.refreshFailed].filter(Boolean).join('. ')
    : state.status === 'loading' ? t.loading : t.unavailable;

  return (
    <section id={air ? undefined : 'overview-weather'} tabIndex={-1} aria-labelledby={titleId}
      className={air ? 'overview-panel overview-air' : 'overview-panel overview-weather'} data-category={history?.aqi?.category}>
      <div className="overview-title">
        <h3 id={titleId}>{title}</h3>
        {air ? <a className="overview-chip" href={camsSource}>{t.airModel}</a> : <span className="overview-chip">{t.weatherModel}</span>}
      </div>
      <p className="overview-data-status" role="status" aria-live="polite" aria-atomic="true">
        {title}. {announcement}
      </p>
      {ready ? (
        <>
          {air ? <AirRows current={data.current} history={history} counted={counted} cautious={cautious} t={t} format={format} />
            : <WeatherRows current={data.current} hourly={data.hourly} now={now} counted={counted} t={t} format={format} />}
          <p className="overview-meta">
            <time dateTime={new Date(state.timestamp).toISOString()}>
              {minutes < 60 ? t.updatedMinutes(format(minutes)) : updated}
            </time>
            {state.refreshing && <span className="overview-refresh-state"> · {t.refreshOngoing}</span>}
            {state.refreshFailed && <span className="overview-refresh-state" data-failed="true"> · {t.refreshFailed}</span>}{' · '}
            <a className="overview-source" href={sourceLinks[kind]}>{t.source[0]} <span className="overview-provider">{t.source[1]}</span></a>
          </p>
          {state.refreshFailed && <button type="button" className="button secondary" onClick={retry}>{t.retry}</button>}
        </>
      ) : (
        <div className="overview-panel-state">
          {state.status === 'loading' ? (
            <div className="overview-skeleton" aria-hidden="true">
              <span /><span /><span />
            </div>
          ) : (
            <>
              <p>{t.unavailable}</p>
              <button type="button" className="button secondary" onClick={event => {
                event.currentTarget.closest('.overview-panel')?.focus({ preventScroll: true });
                retry();
              }}>{t.retry}</button>
            </>
          )}
        </div>
      )}
    </section>
  );
}

export function isEnvironmentReady(state, now) {
  return state.status === 'ready' && now < state.expiresAt;
}

export function useHomeEnvironment(active) {
  const [air, retryAir] = useEnvironment('air', active);
  const [weather, retryWeather] = useEnvironment('weather', active);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, minuteMs);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [active]);

  return { air, retryAir, weather, retryWeather, now };
}

async function loadPersonal(path, signal) {
  const response = await fetch(path, { signal, cache: 'no-store' });
  if (!response.ok) return null;
  const { results } = await response.json();
  return Array.isArray(results) ? results : null;
}

export function HomeOverview({ locale, active, environment, district, onDistrict, profiles, onProfiles }) {
  const t = overviewCopy[locale === 'uz' ? 'uz-Latn' : locale] ?? overviewCopy.ru;
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format;
  const { air, retryAir, weather, retryWeather, now } = environment;
  const [session, setSession] = useState(false);
  const [personal, setPersonal] = useState(null);
  const [personalReload, setPersonalReload] = useState(0);
  const history = isEnvironmentReady(air, now) ? airHistory(air.data.hourly, air.timestamp) : null;
  const notification = useApprovedNotifications({ active, session, alerts: personal?.alerts, now, locale });

  useEffect(() => {
    const onSession = event => {
      setSession(event.detail);
      if (!event.detail) setPersonal(null);
    };
    const onDistrict = () => {
      setPersonal(null);
      setPersonalReload(value => value + 1);
    };
    document.addEventListener('hayot:session', onSession);
    document.addEventListener('hayot:district', onDistrict);
    return () => {
      document.removeEventListener('hayot:session', onSession);
      document.removeEventListener('hayot:district', onDistrict);
    };
  }, []);

  useEffect(() => {
    if (!active || !session) return;
    const controller = new AbortController();
    async function overview() {
      const alerts = await loadPersonal(broadcastsUrl, controller.signal).catch(() => null);
      if (!controller.signal.aborted) setPersonal({ alerts });
    }
    overview();
    return () => controller.abort();
  }, [active, session, personalReload]);

  useEffect(() => {
    if (!active || !session || !notification.enabled) return;
    const controller = new AbortController();
    let timer;
    async function poll() {
      const alerts = await loadPersonal(broadcastsUrl, controller.signal).catch(() => null);
      if (controller.signal.aborted) return;
      setPersonal(previous => ({ ...previous, alerts }));
      timer = setTimeout(poll, 10 * minuteMs);
    }
    timer = setTimeout(poll, 10 * minuteMs);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [active, session, notification.enabled, personalReload]);

  return (
    <aside className="home-overview" aria-labelledby="overview-title">
      <div className="overview-heading">
        <h2 id="overview-title">{t.overview}</h2>
        <OverviewDistrict locale={locale} district={district} onDistrict={onDistrict} />
      </div>
      <div className="overview-grid">
        <EnvironmentPanel kind="air" state={air} retry={retryAir} locale={locale} now={now} t={t} format={format}
          history={history} cautious={profiles.length > 0} />
        <EnvironmentPanel kind="weather" state={weather} retry={retryWeather} locale={locale} now={now} t={t} format={format} />
      </div>
      <HealthProfile locale={locale} profiles={profiles} onProfiles={onProfiles} />
      {session && (canEnableAirAlerts(history?.aqi?.category) || notification.enabled) && (
        <AirNotificationControls locale={locale} notification={notification} />
      )}
      <PersonalOverview session={session} personal={personal} now={now} locale={locale} t={t} format={format} />
    </aside>
  );
}

function PersonalOverview({ session, personal, now, locale, t, format }) {
  const alerts = personal?.alerts?.filter(alert => Date.parse(alert?.valid_until) > now)
    .sort((a, b) => Date.parse(b.issued_at) - Date.parse(a.issued_at));
  const latest = alerts?.[0];
  return (
    <div className="overview-personal">
      <section>
        <h3><a href="/alerts">{t.alerts}</a></h3>
        {!session ? null
          : !personal ? <p role="status">{t.loading}</p>
          : !alerts ? <p role="status">{t.unavailable}</p>
          : <p className="overview-warning-summary">
            <span className="overview-personal-count" data-alert={Boolean(latest)}>
              <OverviewIcon name={latest ? 'warning' : 'check'} />{format(alerts.length)}
            </span>
            <span>{latest ? latest.title || latest.original_text : t.calm}</span>
            {latest?.synthetic && <small className="overview-chip">{t.demo}</small>}
          </p>}
      </section>
    </div>
  );
}
