import React from 'react';

// ФВ-008: an unknown address opens a localized page with a way back to the main page.
const copy = {
  en: ['Page not found', 'Check the address or return to the home page.', 'Home', 'Help'],
  ru: ['Страница не найдена', 'Такой страницы нет в HayotPlus. Проверьте адрес или откройте главную страницу.', 'Открыть главную', 'Справка'],
  'uz-Latn': ['Sahifa topilmadi', 'Bunday sahifa HayotPlusda yo‘q. Manzilni tekshiring yoki bosh sahifani oching.', 'Bosh sahifani ochish', 'Yordam'],
  'uz-Cyrl': ['Саҳифа топилмади', 'Бундай саҳифа HayotPlusда йўқ. Манзилни текширинг ёки бош саҳифани очинг.', 'Бош саҳифани очиш', 'Ёрдам'],
};

export function NotFound({ locale, path }) {
  const [title, body, home, help] = copy[locale] ?? copy.ru;
  return (
    <article className="guide not-found" aria-labelledby="not-found-title">
      <h1 id="not-found-title" tabIndex={-1}>{title}</h1>
      <div className="panel not-found-card">
        <p><code className="not-found-path">{path}</code></p>
        <p>{body}</p>
        <div className="actions not-found-actions">
          <a className="button primary" href="/">{home}</a>
          <a className="text-link" href="/help">{help}</a>
        </div>
      </div>
    </article>
  );
}
