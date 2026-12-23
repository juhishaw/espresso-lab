/** Latte art mode: a top-down cup you pour into with a mouse, finger or keyboard. */
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useT } from '../i18n/useT';
import { cremaColour } from '../model/coffeeColour';
import { live } from '../store/shotRunner';
import { useOrder } from '../store/useOrder';
import { serveOwnArt } from '../store/workflow';
import { useLab } from '../store/useLab';
import { Icon } from '../ui/icons';
import { Modal } from '../ui/Modal';
import { GUIDES, scoreGuide, type GuideName } from './guides';
import { createGrain, GRID, MilkSurface, PITCHER } from './milkSim';

const GUIDE_NAMES = ['heart', 'tulip', 'rosetta', 'free'] as const satisfies readonly GuideName[];
const ARROWS: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

export default function LatteArt() {
  const t = useT();
  const close = useLab((s) => s.setLatteOpen);
  const canvas = useRef<HTMLCanvasElement>(null);
  const spout = useRef<HTMLDivElement>(null);
  const meter = useRef<HTMLDivElement>(null);
  const surface = useRef<MilkSurface>(null);
  surface.current ??= new MilkSurface();

  /** Mutable pour state, read by the animation loop. */
  const pitcher = useRef({ x: 0, y: 0, lastX: 0, lastY: 0, pouring: false, firstDrop: false, milk: PITCHER, dirty: true, keys: new Set<string>(), fast: false });

  const [guide, setGuide] = useState<GuideName>(() => useOrder.getState().art);
  const [status, setStatus] = useState('');
  const [match, setMatch] = useState<number | null>(null);
  const [milkPercent, setMilkPercent] = useState(100);

  const settle = () => {
    const p = pitcher.current;
    setMilkPercent(Math.round((p.milk / PITCHER) * 100));
    setMatch(guide === 'free' || p.milk === PITCHER ? null : scoreGuide(surface.current!.field, guide));
  };
  // The loop below lives for the whole session, so it reaches the latest `settle` by ref.
  const onEmpty = useRef(() => {});
  useEffect(() => {
    onEmpty.current = () => {
      setStatus(t('milkEmpty'));
      settle();
    };
  });

  useEffect(() => {
    const ctx = canvas.current!.getContext('2d')!;
    const image = ctx.createImageData(GRID, GRID);
    const grain = createGrain();
    // The drink keeps the crema of the shot you just pulled.
    const crema = cremaColour(live.shot);
    let frame = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const p = pitcher.current;

      for (const key of p.keys) {
        const [ax, ay] = ARROWS[key]!;
        const speed = p.fast ? 1.8 : 0.45;
        p.x += ax * speed * dt;
        p.y += ay * speed * dt;
      }
      const reach = Math.hypot(p.x, p.y);
      if (reach > 0.92) {
        p.x *= 0.92 / reach;
        p.y *= 0.92 / reach;
      }

      if (p.pouring && p.milk > 0 && dt > 0) {
        p.milk -= surface.current!.stroke([p.lastX, p.lastY], [p.x, p.y], dt, p.milk, p.firstDrop);
        p.firstDrop = false;
        p.dirty = true;
        if (p.milk <= 1e-6) {
          p.milk = 0;
          p.pouring = false;
          onEmpty.current();
        }
      }
      p.lastX = p.x;
      p.lastY = p.y;

      if (p.dirty) {
        surface.current!.render(image.data, crema, grain);
        ctx.putImageData(image, 0, 0);
        p.dirty = false;
      }
      if (spout.current) {
        spout.current.style.left = `${(p.x + 1) * 50}%`;
        spout.current.style.top = `${(p.y + 1) * 50}%`;
        spout.current.style.scale = p.pouring ? '1' : '1.6';
      }
      if (meter.current) meter.current.style.scale = `${p.milk / PITCHER} 1`;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  const setPouring = (on: boolean) => {
    const p = pitcher.current;
    if (on === p.pouring) return;
    if (on && p.milk <= 0) return setStatus(t('milkEmpty'));
    p.pouring = on;
    p.firstDrop = on;
    setStatus(t(on ? 'pouring' : 'pourStopped'));
    if (!on) settle();
  };

  const aim = (e: PointerEvent<HTMLCanvasElement>, jump = false) => {
    const box = e.currentTarget.getBoundingClientRect();
    const p = pitcher.current;
    p.x = ((e.clientX - box.left) / box.width) * 2 - 1;
    p.y = ((e.clientY - box.top) / box.height) * 2 - 1;
    // Landing somewhere new must not drag the surface from the old spot.
    if (jump) [p.lastX, p.lastY] = [p.x, p.y];
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const p = pitcher.current;
    p.fast = e.shiftKey;
    if (e.key in ARROWS) {
      e.preventDefault();
      p.keys.add(e.key);
    } else if (e.key === ' ') {
      e.preventDefault();
      if (!e.repeat) setPouring(!p.pouring);
    }
  };

  const reset = () => {
    surface.current!.clear();
    const p = pitcher.current;
    Object.assign(p, { milk: PITCHER, pouring: false, dirty: true });
    setMatch(null);
    setMilkPercent(100);
    setStatus('');
  };

  const save = () => {
    canvas.current?.toBlob((blob) => {
      if (!blob) return;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'latte-art.png';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    });
  };

  const shape = guide === 'free' ? null : GUIDES[guide];

  return (
    <Modal label={t('latteTitle')} onClose={() => close(false)} className="h-dvh max-h-none w-screen max-w-none bg-page p-0">
      <div className="mx-auto grid min-h-full max-w-6xl content-center items-center gap-5 p-4 sm:p-6 lg:grid-cols-[1fr_20rem] lg:gap-12">
        <div className="flex items-center justify-between lg:hidden">
          <h2 className="font-display text-3xl">{t('latteTitle')}</h2>
          <CloseButton onClick={() => close(false)} />
        </div>

        {/* Saucer, cup wall, then the drink */}
        <div className="mx-auto grid aspect-square w-[min(100%,72svh,38rem)] place-items-center rounded-full bg-[radial-gradient(circle_at_38%_32%,#fffaf1,#e3d5c1_62%,#c5b297)] p-[7%] shadow-2xl">
          <div className="relative size-full rounded-full bg-[radial-gradient(circle_at_60%_66%,#fffdf8,#d9c9b3)] p-[4.500%] shadow-[0_10px_34px_rgb(60_32_10/.5)]">
            <div className="relative size-full">
              <canvas
                ref={canvas}
                width={GRID}
                height={GRID}
                tabIndex={0}
                role="application"
                aria-label={t('latteCanvas')}
                className="size-full cursor-none touch-none rounded-full shadow-[inset_0_0_30px_rgb(0_0_0/.5)] outline-offset-8"
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  aim(e, true);
                  setPouring(true);
                }}
                onPointerMove={(e) => aim(e)}
                onPointerUp={() => setPouring(false)}
                onPointerCancel={() => setPouring(false)}
                onKeyDown={onKeyDown}
                onKeyUp={(e) => {
                  pitcher.current.keys.delete(e.key);
                  pitcher.current.fast = e.shiftKey;
                }}
                onBlur={() => {
                  pitcher.current.keys.clear();
                  setPouring(false);
                }}
              />
              {shape && (
                <svg viewBox="-1 -1 2 2" className="pointer-events-none absolute inset-0" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
                  {/* Dark under light, so the guide shows on both crema and milk. */}
                  <path d={shape.outline} stroke="#2a1208" strokeOpacity=".65" strokeWidth=".017" />
                  <path d={shape.outline} stroke="#fff4df" strokeWidth=".008" strokeDasharray=".04 .03" />
                  {shape.pours.map(({ path }, i) => (
                    <g key={i}>
                      <polyline points={path.join(' ')} stroke="#2a1208" strokeOpacity=".6" strokeWidth=".018" strokeDasharray=".001 .045" />
                      <circle cx={path[0]![0]} cy={path[0]![1]} r=".058" fill="#2a1208" stroke="#fff4df" strokeWidth=".01" />
                      <text x={path[0]![0]} y={path[0]![1] + 0.027} textAnchor="middle" fontSize=".078" fontWeight="700" fill="#fff4df">{i + 1}</text>
                    </g>
                  ))}
                </svg>
              )}
              <div ref={spout} aria-hidden="true" className="pointer-events-none absolute size-4 -translate-1/2 rounded-full border-2 border-[#fffaf0] bg-[#fffaf0]/50 shadow-[0_0_0_2px_#2a1208]" />
            </div>
          </div>
        </div>

        <div className="grid gap-4">
          <div className="flex items-center justify-between max-lg:hidden">
            <h2 className="font-display text-4xl">{t('latteTitle')}</h2>
            <CloseButton onClick={() => close(false)} />
          </div>
          <fieldset>
            <legend className="mb-2 text-soft">{t('guide')}</legend>
            <div className="grid grid-cols-2 gap-2">
              {GUIDE_NAMES.map((name) => (
                <label key={name} className="button-quiet grid cursor-pointer place-items-center text-center has-checked:border-accent has-checked:bg-accent has-checked:text-accent-ink has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-(--focus)">
                  <input
                    type="radio"
                    name="guide"
                    className="sr-only"
                    checked={guide === name}
                    onChange={() => {
                      setGuide(name);
                      reset();
                    }}
                  />
                  {t(name === 'free' ? 'freePour' : name)}
                </label>
              ))}
            </div>
          </fieldset>
          <p className="text-lg leading-snug">{t(`steps_${guide}`)}</p>
          <p className="leading-snug text-soft">{t('latteHelp')}</p>
          <p className="leading-snug text-soft max-lg:sr-only">{t('latteKeys')}</p>

          <div>
            <div className="mb-1 flex justify-between">
              <span>{t('milkLeft')}</span>
              {match !== null && (
                <strong className="steady">
                  {t('guideMatch')} {match}%
                </strong>
              )}
            </div>
            <div role="meter" aria-label={t('milkLeft')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={milkPercent} className="h-3 overflow-hidden rounded-full border border-line">
              <div ref={meter} className="h-full origin-left bg-accent" />
            </div>
          </div>
          <button className="button-primary" aria-disabled={milkPercent === 100} onClick={() => milkPercent < 100 && serveOwnArt(surface.current!.field)}>{t('serveThis')}</button>
          <div className="flex flex-wrap gap-2">
            <button className="button-quiet flex-1" onClick={reset}>{t('startOver')}</button>
            <button className="button-quiet flex-1" onClick={save}>{t('saveImage')}</button>
          </div>
          <p role="status" className="sr-only">
            {status} {match !== null && `${t('guideMatch')} ${match}%`}
          </p>
        </div>
      </div>
    </Modal>
  );
}

function CloseButton({ onClick }: { onClick: () => void }) {
  const t = useT();
  return (
    <button className="icon-button" onClick={onClick} aria-label={t('close')}>
      <Icon name="close" />
    </button>
  );
}
