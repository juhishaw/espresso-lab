/**
 * The opening film and its words. It plays by itself, and the wheel, a swipe, the arrow keys or
 * the dots move it along. It can be paused, and skipped at any point.
 * With reduced motion, or without 3D, it is one still page.
 */
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { BRAND } from '../brand';
import { useT } from '../i18n/useT';
import { CURTAIN, CUTS, END, film, SCENES, sceneAt, STARTS } from '../scene/film';
import { useLab } from '../store/useLab';
import { finishWake } from '../store/useWake';
import { canRun3D } from './SceneStage';
import { useReducedMotion } from './useMedia';

const WakeScene = lazy(() => import('../scene/WakeScene'));
const move = (to: number) => (film.goal = Math.min(END, Math.max(0, to)));

export default function Wake() {
  const t = useT();
  const lang = useLab((s) => s.lang);
  const calm = useReducedMotion();
  const [has3D, setHas3D] = useState(canRun3D);
  const still = calm || !has3D;
  const [scene, setScene] = useState(0);
  const [paused, setPaused] = useState(false);
  const [ready, setReady] = useState(false);
  const curtain = useRef<HTMLDivElement>(null);
  const shown = still ? SCENES.length - 1 : scene;

  useEffect(() => {
    film.time = film.goal = 0;
  }, []);

  useEffect(() => {
    if (still || !ready) return;
    let frame = 0;
    let last = performance.now();
    // After you scroll, it waits a moment before it carries on by itself.
    let rest = 0;
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      rest = Math.max(0, rest - dt);
      if (!paused && !rest) move(film.goal + dt);
      setScene(sceneAt(film.time));
      const near = CUTS.map((c) => (film.time - c) / CURTAIN).find((k) => Math.abs(k) < 1);
      if (curtain.current) curtain.current.style.transform = `translateY(${near === undefined ? 130 : -Math.sign(near) * 115 * Math.max(0, (Math.abs(near) - 0.12) / 0.88)}%)`;
      frame = requestAnimationFrame(tick);
    };
    const push = (by: number) => {
      rest = 1.2;
      move(film.goal + by);
    };
    const wheel = (e: WheelEvent) => push(Math.max(-0.7, Math.min(0.7, e.deltaY * 0.005)));
    let y = 0;
    const start = (e: TouchEvent) => (y = e.touches[0]!.clientY);
    const swipe = (e: TouchEvent) => {
      const now = e.touches[0]!.clientY;
      push((y - now) * 0.014);
      y = now;
    };
    const key = (e: KeyboardEvent) => {
      const step = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 }[e.key];
      if (step) move(STARTS[Math.min(STARTS.length - 1, Math.max(0, sceneAt(film.goal) + step))]! + 0.02);
      if (e.key === 'Escape') finishWake();
    };
    frame = requestAnimationFrame(tick);
    addEventListener('wheel', wheel, { passive: true });
    addEventListener('touchstart', start, { passive: true });
    addEventListener('touchmove', swipe, { passive: true });
    addEventListener('keydown', key);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('wheel', wheel);
      removeEventListener('touchstart', start);
      removeEventListener('touchmove', swipe);
      removeEventListener('keydown', key);
    };
  }, [still, paused, ready]);

  return (
    <main className="wake" data-scene={SCENES[shown]} data-ready={ready || still || undefined}>
      {has3D && (
        <div className="wake-stage" aria-hidden="true">
          <Suspense fallback={null}><WakeScene still={still} onReady={() => setReady(true)} onContextLost={() => setHas3D(false)} /></Suspense>
        </div>
      )}
      <div className="wake-shade" />
      {SCENES.map((id, i) => {
        const Title = i ? 'h2' : 'h1';
        const lines = i ? [t(`wake_${id}_1` as 'wake_origin_1'), t(`wake_${id}_2` as 'wake_origin_2')] : BRAND.headline[lang];
        return (
          <section key={id} className="wake-words" data-on={i === shown || undefined} inert={i !== shown}>
            {i > 0 && i < 4 && <p className="wake-number">0{i}</p>}
            <Title className="display">{lines.map((x) => <span key={x} className="block">{x}</span>)}</Title>
            <p className="wake-line">{t(`wake_${id}` as 'wake_bar')}</p>
            {(i === 0 || i === SCENES.length - 1) && <button className="button-primary wake-play" onClick={finishWake}>{t('play')}</button>}
          </section>
        );
      })}
      <div ref={curtain} className="wake-curtain" style={{ transform: 'translateY(130%)' }} />
      <p className="wake-brand" aria-hidden="true">{BRAND.name[lang]}</p>
      {!still && (
        <>
          <button className="button-quiet wake-skip" onClick={finishWake}>{t('skipIntro')}</button>
          <div className="wake-bar">
            <button className="wake-pause" onClick={() => setPaused(!paused)} aria-label={t(paused ? 'resume' : 'pause')}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">{paused ? <path d="M7 4.5v15l12-7.5z" /> : <path d="M6 5h4v14H6zM14 5h4v14h-4z" />}</svg>
            </button>
            {SCENES.map((id, i) => <button key={id} className="wake-dot" aria-label={`${i + 1} / ${SCENES.length}`} aria-current={i === shown || undefined} onClick={() => move(STARTS[i]! + 0.02)} />)}
          </div>
        </>
      )}
    </main>
  );
}
