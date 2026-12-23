/**
 * The welcome on a first visit: a short clip of the barista tipping his cap. It plays once and
 * holds on the last frame. With reduced motion, or if the video cannot play, it is a still picture.
 */
import { useEffect } from 'react';
import poster from '../assets/intro.jpg';
import clip from '../assets/intro.mp4';
import { BRAND } from '../brand';
import { useT } from '../i18n/useT';
import { useLab } from '../store/useLab';
import { finishWake } from '../store/useWake';
import { useReducedMotion } from './useMedia';

export default function Wake() {
  const t = useT();
  const lang = useLab((s) => s.lang);
  const calm = useReducedMotion();

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && finishWake();
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);

  return (
    <main className="wake">
      {calm ? <img className="wake-clip" src={poster} alt="" /> : <video className="wake-clip" src={clip} poster={poster} autoPlay muted playsInline preload="auto" aria-hidden="true" tabIndex={-1} />}
      <div className="wake-shade" />
      <p className="wake-brand" aria-hidden="true">{BRAND.name[lang]}</p>
      <div className="wake-words">
        <h1 className="display">{BRAND.headline[lang].map((line) => <span key={line} className="block">{line}</span>)}</h1>
        <p className="wake-line">{t('wake')}</p>
      </div>
      <button className="button-primary wake-play" onClick={finishWake}>{t('play')}</button>
      <button className="button-quiet wake-skip" onClick={finishWake}>{t('skipIntro')}</button>
    </main>
  );
}
