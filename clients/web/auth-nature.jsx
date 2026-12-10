import React, { useEffect, useId, useRef, useState } from 'react';
import natureVideo from './auth-nature.mp4';
import naturePoster from './auth-nature-poster.webp';
import natureCopy from './auth-nature-copy.json';
import { districtLabelColumn, districts } from './districts.js';

export function AuthNature({ label, locale }) {
  const videoRef = useRef(null);
  const transcript = useId();
  const [scene, setScene] = useState(0);
  const titles = natureCopy.titles[locale] ?? natureCopy.titles.ru;
  const districtScene = scene === 2;
  const title = titles[scene > 1 ? scene - 1 : scene];
  const districtColumn = districtLabelColumn(locale);

  useEffect(() => {
    const video = videoRef.current;
    const canAutoplay = matchMedia('(min-width: 1025px) and (prefers-reduced-motion: no-preference)');
    if (!canAutoplay.matches || navigator.connection?.saveData) return;

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || !canAutoplay.matches) return;
      observer.disconnect();
      if (video.paused && video.currentTime === 0) video.play().catch(() => {});
    }, { threshold: 0.55 });
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="auth-nature">
      <video ref={videoRef} src={natureVideo} poster={naturePoster}
        width="960" height="540" controls muted playsInline preload="none" aria-label={label}
        aria-describedby={transcript}
        onTimeUpdate={event => setScene(natureCopy.starts.findLastIndex(start => start <= event.currentTarget.currentTime))}
      />
      <div className="auth-nature-titles" aria-hidden="true">
        <div className="auth-nature-title" key={scene}>
          <p className="auth-nature-heading">{title.heading.join('')}</p>
          {districtScene ? (
            <ul className="auth-nature-districts">
              {districts.map(district => <li key={district[0]}>{district[districtColumn]}</li>)}
            </ul>
          ) : <p className="auth-nature-description">{title.body}</p>}
        </div>
      </div>
      <span className="visually-hidden" id={transcript}>
        {titles.map(({ heading, body }, index) =>
          [heading.join(''), body, index === 1 && districts.map(district => district[districtColumn]).join(', ')]
            .filter(Boolean).join(' ')
        ).join(' ')}
      </span>
    </div>
  );
}
