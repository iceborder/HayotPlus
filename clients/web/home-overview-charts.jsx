import React from 'react';

const symbols = {
  coat: 'm9 4-4 2-3 6 3 2 2-3v9h10v-9l2 3 3-2-3-6-4-2-3 3-3-3Zm3 3v13',
  clear: 'M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4m0-12.8L17 7M7 17l-1.4 1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  cloudy: 'M6 18a4 4 0 0 1-.2-8 6 6 0 0 1 11.5 1.2A3.5 3.5 0 1 1 18 18Z',
  rain: 'M6 15a3 3 0 1 1 0-6 5 5 0 0 1 9.4-.8A3.5 3.5 0 1 1 17 15ZM8 18l-1 3m5-3-1 3m5-3-1 3',
  snow: 'M6 15a3 3 0 1 1 0-6 5 5 0 0 1 9.4-.8A3.5 3.5 0 1 1 17 15ZM7 18v2m-1-1h2m4 0v2m-1-1h2m4-2v2m-1-1h2',
  fog: 'M6 10a3 3 0 0 1 3-3 5 5 0 0 1 9.2 2.3M4 13h16M4 17h14M7 21h13',
  droplet: 'M12 3c-2 3-6 7.4-6 11a6 6 0 0 0 12 0c0-3.6-4-8-6-11Z',
  thunderstorm: 'M6 14a3 3 0 1 1 0-6 5 5 0 0 1 9.4-.8A3.5 3.5 0 1 1 17 14h-2m-4 0-2 4h4l-2 4',
  unknown: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-1v5m0-8h.01',
  check: 'm5 12 4 4L19 6',
  warning: 'M12 4 3 20h18L12 4Zm0 6v4m0 3h.01',
  air: 'M3 8h13a2.5 2.5 0 1 0-2.5-2.5M2 12h17a2 2 0 1 1-2 2M4 16h8a2.5 2.5 0 1 1-2.5 2.5',
  calendar: 'M4 6h16v14H4ZM8 3v6m8-6v6M4 11h16',
  arrow: 'M4 12h15m-5-5 5 5-5 5',
};

export function OverviewIcon({ name, className, label }) {
  return (
    <svg viewBox="0 0 24 24" className={className} width="24" height="24" role={label ? 'img' : undefined}
      aria-label={label} aria-hidden={label ? undefined : true} fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={symbols[name] ?? symbols.unknown} />
    </svg>
  );
}

export function Sparkline({ values, caption, unit, format, t }) {
  const present = values.filter(Number.isFinite);
  const min = Math.min(...present);
  const max = Math.max(...present);
  const span = max - min;
  let path = '';
  let continues = false;
  values.forEach((value, index) => {
    if (!Number.isFinite(value)) {
      continues = false;
      return;
    }
    const x = 4 + index * 232 / (values.length - 1);
    const y = span === 0 ? 32 : 56 - (value - min) / span * 48;
    path += continues ? ` L${x} ${y}` : ` M${x} ${y} l0.01 0`;
    continues = true;
  });
  return (
    <figure className="overview-chart">
      <figcaption>{caption}</figcaption>
      {present.length ? (
        <svg className="overview-sparkline" viewBox="0 0 240 64" preserveAspectRatio="none"
          role="img" aria-label={`${caption}. ${t.chartRange(format(min), format(max), unit)}`}>
          <path className="overview-chart-baseline" d="M4 61H236" vectorEffect="non-scaling-stroke" />
          <path className="overview-line-outline" d={path} vectorEffect="non-scaling-stroke" />
          <path className="overview-line" d={path} vectorEffect="non-scaling-stroke" />
        </svg>
      ) : <p className="overview-sparkline overview-chart-empty">{t.chartUnavailable}</p>}
    </figure>
  );
}

export function AqiScale({ index }) {
  const marker = Math.min(497, Math.max(3, index));
  return (
    <div className="overview-scale" aria-hidden="true">
      <svg viewBox="0 0 500 16" preserveAspectRatio="none">
        <line className="overview-scale-marker" x1={marker} x2={marker} y1="1" y2="15" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}
