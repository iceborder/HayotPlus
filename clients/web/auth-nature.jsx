import React, { useEffect, useId, useState } from 'react';
import natureVideo from './auth-nature.mp4';
import naturePoster from './auth-nature-poster.webp';
import natureCopy from './auth-nature-copy.json';
import { districtLabelColumn, districts } from './districts.js';

export function AuthNature({ label, locale }) {
  const [reduceMotion, setReduceMotion] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const transcript = useId();
  const [scene, setScene] = useState(0);
  const titles = natureCopy.titles[locale] ?? natureCopy.titles.ru;
  const districtScene = scene === 2;
  const title = titles[scene > 1 ? scene - 1 : scene];
  const districtColumn = districtLabelColumn(locale);

  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => { setReduceMotion(preference.matches); setScene(0); };
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);

  return (
    <div className="auth-nature">
      <video key={reduceMotion ? 'poster' : 'play'} src={reduceMotion ? undefined : natureVideo} poster={naturePoster}
        width="960" height="540" autoPlay={!reduceMotion} muted playsInline disablePictureInPicture disableRemotePlayback aria-label={label}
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
