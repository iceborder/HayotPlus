import React, { useEffect, useRef, useState } from 'react';
import { authLabels } from './auth-copy.js';
import { sessionApi, staticDemo } from './session-api.js';
import { botUrl, telegramWebApp } from './telegram-bridge.js';
import { AuthNature } from './auth-nature.jsx';
import { PhoneAuthForm } from './phone-auth-form.jsx';
import { phoneAuthLabels } from './phone-auth-copy.js';
import './auth-page.css';

const errorKeys = new Map([
  ['active_session', 'activeSession'],
  ['telegram_invalid', 'reopen'],
  ['telegram_reopen', 'reopen'],
  ['telegram_unavailable', 'unavailable'],
]);

export function AuthPage({ page, locale, signedIn, highContrast }) {
  const t = authLabels(locale);
  const phoneLabels = phoneAuthLabels(locale);
  const register = page === '/register';
  const [webApp, setWebApp] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState(false);
  const heading = useRef(null);
  const previousSession = useRef(signedIn);

  useEffect(() => {
    let mounted = true;
    telegramWebApp.then(app => { if (mounted) setWebApp(app); });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (previousSession.current !== null && previousSession.current !== signedIn) heading.current.focus();
    previousSession.current = signedIn;
  }, [signedIn]);

  async function submit() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await sessionApi('/session-bootstrap');
      if (signedIn) {
        await sessionApi('/api/v1/logout/', 'POST', {});
        setCreated(false);
      } else {
        const result = await sessionApi('/api/v1/auth/telegram/session/', 'POST', { init_data: webApp.initData });
        if (!result?.user_id) throw new Error('missing session');
      }
      document.dispatchEvent(new Event('hayot:auth-changed'));
    } catch (failure) {
      setError(errorKeys.get(failure.code) ?? 'failed');
    } finally {
      setBusy(false);
    }
  }

  const title = signedIn ? t.account : register ? t.registerTitle : t.loginTitle;
  const intro = staticDemo ? t.unavailable : signedIn ? (created ? phoneLabels.created : t.signedIn)
    : register ? phoneLabels.registerIntro : phoneLabels.loginIntro;
  const ready = !staticDemo && signedIn !== null;
  const inTelegram = Boolean(webApp?.initData);

  return (
    <section className="auth-scene" aria-labelledby="auth-title">
      <div className="auth-layout">
        <div className="auth-card">
          {!staticDemo && !signedIn && (
            <nav className="auth-switch" aria-label={t.navigation}>
              <a href="/login" aria-current={!register ? 'page' : undefined}>{t.login}</a>
              <a href="/register" aria-current={register ? 'page' : undefined}>{t.register}</a>
            </nav>
          )}
          <div className="auth-intro">
            <h1 id="auth-title" tabIndex={-1} ref={heading}>{title}</h1>
            <p>{intro}</p>
          </div>
          <div className="auth-actions">
            {!staticDemo && signedIn === null && <p role="status">{t.pending}</p>}
            {ready && signedIn && (
              <a href="/today" className="auth-primary">{t.today}<span aria-hidden="true">→</span></a>
            )}
            {ready && !signedIn && <PhoneAuthForm register={register} locale={locale} labels={t} onComplete={wasCreated => {
              setCreated(wasCreated);
              document.dispatchEvent(new Event('hayot:auth-changed'));
            }} />}
            {ready && (signedIn || inTelegram) && (
              <button className="auth-secondary" disabled={busy} type="button" onClick={submit}>
                {busy ? t.submitting : signedIn ? t.signOut : register ? t.signUp : t.signIn}
                {!signedIn && !busy && <span aria-hidden="true">→</span>}
              </button>
            )}
            {ready && !signedIn && !inTelegram && botUrl && (
              <a className="auth-secondary" href={botUrl} rel="noreferrer">{t.openBot}<span aria-hidden="true">↗</span></a>
            )}
            <p role="alert" className="auth-error">{error && t[error]}</p>
            {!signedIn && <a className="auth-secondary" href="/today">{t.guest}</a>}
          </div>
        </div>
        {!highContrast && <AuthNature label={t.natureVideo} locale={locale} />}
      </div>
    </section>
  );
}
