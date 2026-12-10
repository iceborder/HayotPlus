import React, { useEffect, useRef, useState } from 'react';
import { phoneAuthLabels } from './phone-auth-copy.js';
import { sessionApi } from './session-api.js';

const registration = '/api/v1/auth/web-registration/';
const terminal = {
  expired: 'registration_restart', cancelled: 'registration_restart', complete: 'registration_restart',
  locked: 'registration_locked', conflict: 'registration_conflict',
};
const progress = {
  code: 'sent', sending: 'sending', delivery_failed: 'deliveryFailed', code_expired: 'codeExpired',
};

function formatPhone(input, raw = input.value, caret = input.selectionStart ?? raw.length) {
  const international = /^\s*\+998/.test(raw) || /^998[0-9]{9}$/.test(raw.replace(/\D/g, ''));
  const prefixLength = international ? 3 : 0;
  const digits = raw.replace(/\D/g, '').slice(prefixLength, prefixLength + 9);
  const digitsBeforeCaret = Math.max(0, raw.slice(0, caret).replace(/\D/g, '').length - prefixLength);
  const formatted = [digits.slice(0, 2), digits.slice(2, 5), digits.slice(5, 7), digits.slice(7)].filter(Boolean).join(' ');
  let position = 0;
  for (let seen = 0; position < formatted.length && seen < digitsBeforeCaret; position += 1) {
    if (formatted[position] !== ' ') seen += 1;
  }
  if (input.value !== formatted) {
    input.value = formatted;
    input.setSelectionRange(position, position);
  }
}

function pastePhone(event) {
  const input = event.currentTarget;
  const pasted = event.clipboardData.getData('text').trim();
  event.preventDefault();
  if (pasted.startsWith('+') && !pasted.startsWith('+998')) return;
  if (pasted.startsWith('+998') || /^998[0-9]{9}$/.test(pasted.replace(/\D/g, ''))) {
    formatPhone(input, pasted);
    return;
  }
  const { selectionStart, selectionEnd, value } = input;
  formatPhone(input, value.slice(0, selectionStart) + pasted + value.slice(selectionEnd), selectionStart + pasted.length);
}

function skipPhoneSeparator(event) {
  const input = event.currentTarget;
  const { selectionStart: caret, selectionEnd, value } = input;
  if (caret !== selectionEnd) return;
  if (event.key === 'Backspace' && value[caret - 1] === ' ') input.setSelectionRange(caret - 1, caret - 1);
  if (event.key === 'Delete' && value[caret] === ' ') input.setSelectionRange(caret + 1, caret + 1);
}

export function PhoneAuthForm({ register, locale, labels, onComplete }) {
  const t = phoneAuthLabels(locale);
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [readError, setReadError] = useState('');
  const [reload, setReload] = useState(0);
  const field = useRef(null);
  const firstStep = useRef(null);
  const stateRef = useRef(null);
  const step = !register || state?.stage === 'phone' ? 'phone'
    : state?.stage === 'password' ? 'password' : state?.telegram_url ? 'code' : state?.stage;

  useEffect(() => {
    if (!register || busy) return;
    let stopped = false;
    let checking = false;
    async function refresh() {
      if (checking || document.hidden) return;
      checking = true;
      try {
        const current = await sessionApi(registration);
        if (!stopped) {
          if (stateRef.current?.request_id && current.stage === 'phone') setError('registration_restart');
          stateRef.current = current;
          setState(current);
          setReadError('');
        }
      } catch (failure) {
        if (!stopped) setReadError(failure.code || 'failed');
      } finally {
        checking = false;
      }
    }
    refresh();
    const timer = window.setInterval(() => {
      if (stateRef.current?.request_id && !terminal[stateRef.current.stage]) refresh();
    }, 4000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [register, busy, reload]);

  useEffect(() => {
    if (firstStep.current && firstStep.current !== step) field.current?.focus();
    if (step) firstStep.current = step;
  }, [step]);

  async function submit(event, action) {
    event.preventDefault();
    if (busy) return;
    const values = new FormData(event.currentTarget);
    const phone = `+998 ${values.get('phone') ?? ''}`;
    const password = values.get('password');
    const code = values.get('code');
    setBusy(true);
    setError('');
    try {
      await sessionApi('/session-bootstrap');
      if (action === 'login') {
        await sessionApi('/api/v1/auth/phone/session/', 'POST', { phone, password });
        onComplete(false);
        return;
      }
      const result = action === 'start'
        ? await sessionApi(registration, 'POST', { phone, locale })
        : await sessionApi(`${registration}${action}/`, 'POST', {
          request_id: state.request_id,
          ...(action === 'verify' ? { code: code.trim() } : action === 'complete' ? { password } : {}),
        });
      if (action === 'complete') {
        onComplete(true);
      } else {
        stateRef.current = result;
        setState(result);
      }
    } catch (failure) {
      setError(failure.code || 'failed');
      if (failure.code === 'active_session' || action === 'complete' && !failure.code) {
        document.dispatchEvent(new Event('hayot:auth-changed'));
      }
    } finally {
      setBusy(false);
    }
  }

  const phoneField = (
    <div className="auth-field">
      <label htmlFor="auth-phone">{t.phone}</label>
      <div className="auth-phone-input">
        <span aria-hidden="true">+998</span>
        <input id="auth-phone" name="phone" type="tel" inputMode="numeric" required ref={field}
          pattern="[0-9]{2} [0-9]{3} [0-9]{2} [0-9]{2}" autoComplete={register ? 'tel-national' : 'username'}
          onChange={event => formatPhone(event.currentTarget)} onPaste={pastePhone} onKeyDown={skipPhoneSeparator}
          aria-invalid={error === 'invalid_phone' || error === 'invalid_credentials' || undefined}
          aria-describedby="auth-phone-hint auth-phone-error" />
      </div>
      <p id="auth-phone-hint">{t.phoneHint}</p>
    </div>
  );
  const passwordField = (create) => (
    <div className="auth-field">
      <label htmlFor="auth-password">{create ? t.newPassword : t.password}</label>
      {create && <p id="auth-password-hint">{t.passwordHint}</p>}
      <input id="auth-password" name="password" type="password" required ref={create ? field : undefined}
        minLength={create ? 12 : undefined} maxLength={4096} autoComplete={create ? 'new-password' : 'current-password'}
        aria-invalid={error === 'invalid_password' || error === 'invalid_credentials' || undefined}
        aria-describedby={create ? 'auth-password-hint auth-phone-error' : 'auth-phone-error'} />
    </div>
  );
  const button = label => <button className="auth-primary" disabled={busy}>{busy ? labels.submitting : label}</button>;
  const terminalError = terminal[state?.stage];
  const displayedError = terminalError || error || readError;

  return (
    <div className="auth-actions">
      {register && !state && !readError && <p role="status">{t.loading}</p>}
      {register && !state && readError && <button type="button" className="auth-secondary" onClick={() => setReload(value => value + 1)}>{t.retry}</button>}
      {register && state?.bot_online === false && (step === 'phone' || step === 'code' && state.stage !== 'code') && (
        <p role="status">{t.registration_unavailable}</p>
      )}
      {step === 'phone' && (
        <form className={register ? 'auth-actions auth-inline-form' : 'auth-actions'} aria-busy={busy} onSubmit={event => submit(event, register ? 'start' : 'login')}>
          {register ? phoneField : <div className="auth-login-fields">{phoneField}{passwordField(false)}</div>}
          {button(register ? t.next : t.login)}
        </form>
      )}
      {step === 'code' && (
        <>
          <p>{t.contact}</p>
          <a className="auth-secondary" href={state.telegram_url} target="_blank" rel="noopener noreferrer">
            {t.open} · @{state.bot}
          </a>
          <p>{t.tab}</p>
          <p role="status">{progress[state.stage] && t[progress[state.stage]]}</p>
          {state.stage === 'code' && <p>{t.resend}</p>}
          <form className="auth-actions auth-inline-form" aria-busy={busy} onSubmit={event => submit(event, 'verify')}>
            <div className="auth-field">
              <label htmlFor="auth-code">{t.code}</label>
              <input id="auth-code" name="code" type="text" inputMode="numeric" autoComplete="one-time-code"
                required ref={field} pattern="[0-9]{6}" maxLength={6}
                aria-invalid={error === 'invalid_code' || undefined} aria-describedby="auth-phone-error" />
            </div>
            {button(t.verify)}
          </form>
        </>
      )}
      {step === 'password' && (
        <form className="auth-actions auth-inline-form" aria-busy={busy} onSubmit={event => submit(event, 'complete')}>
          {passwordField(true)}
          {button(t.finish)}
        </form>
      )}
      {register && state?.request_id && step !== 'phone' && (
        <form className="auth-actions auth-change-number" onSubmit={event => submit(event, 'cancel')}>
          <button className="auth-secondary" ref={terminalError ? field : undefined} disabled={busy}>
            {terminalError ? t.restart : t.change}
          </button>
        </form>
      )}
      <p id="auth-phone-error" role="alert" className="auth-error">{displayedError && (t[displayedError] || labels[displayedError === 'active_session' ? 'activeSession' : 'failed'])}</p>
    </div>
  );
}
