import { staticDemo } from './session-api.js';

const sdk = 'https://telegram.org/js/telegram-web-app.js?65';
const username = import.meta.env.VITE_HAYOTPLUS_TELEGRAM_BOT_USERNAME ?? '';
export const botUrl = /^[a-zA-Z0-9_]{5,32}$/.test(username) ? `https://t.me/${username}` : null;

export const telegramWebApp = staticDemo ? Promise.resolve(null) : new Promise(resolve => {
  if (window.Telegram?.WebApp) {
    resolve(window.Telegram.WebApp);
    return;
  }
  const script = document.createElement('script');
  script.src = sdk;
  script.async = true;
  script.addEventListener('load', () => {
    window.Telegram?.WebApp?.ready();
    resolve(window.Telegram?.WebApp ?? null);
  }, { once: true });
  script.addEventListener('error', () => resolve(null), { once: true });
  document.head.append(script);
});
