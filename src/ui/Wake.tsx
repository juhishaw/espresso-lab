/**
 * The opening: scroll, and a bean splits, a pour-over blooms and a heart forms in the cup.
 * GSAP ties one timeline to the scrollbar and Lenis smooths the wheel. Skippable at any point.
 * With reduced motion it is three still pictures on an ordinary page.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { useEffect, useRef } from 'react';
import { BRAND } from '../brand';
import { useT } from '../i18n/useT';
import { useLab } from '../store/useLab';
import { finishWake } from '../store/useWake';
import { useReducedMotion } from './useMedia';

gsap.registerPlugin(ScrollTrigger);

export default function Wake() {
  const t = useT();
  const lang = useLab((s) => s.lang);
  const still = useReducedMotion();
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    if (still || !root.current) return;
    const lenis = new Lenis();
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    const scene = gsap.context(() => {
      const line = gsap.timeline({ defaults: { ease: 'power2.out' }, scrollTrigger: { trigger: '.wake-pin', start: 'top top', end: '+=420%', pin: true, scrub: 0.6 } });
      const leave = (x: string, at: number) => line.to(x, { autoAlpha: 0, y: -60, duration: 0.6, ease: 'power2.in' }, at);
      const enter = (x: string, at: number) => line.fromTo(x, { autoAlpha: 0, y: 70 }, { autoAlpha: 1, y: 0, duration: 0.8 }, at);
      line
        .to('.w-left', { x: -92, rotation: -13, transformOrigin: '50% 100%', duration: 1.4 }, 0.1)
        .to('.w-right', { x: 92, rotation: 13, transformOrigin: '50% 100%', duration: 1.4 }, 0.1)
        .fromTo('.w-glow', { opacity: 0, scale: 0.4, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1, duration: 1.4 }, 0.1)
        .to('.wk-1 h1', { scale: 1.1, duration: 1.5 }, 0);
      leave('.wk-1', 1.7);
      enter('.wk-2', 2.1);
      line
        .fromTo('.w-stream', { scaleY: 0, transformOrigin: '50% 0%' }, { scaleY: 1, duration: 0.5 }, 2.6)
        .fromTo('.w-bed', { scale: 0.86, transformOrigin: '50% 100%' }, { scale: 1.1, duration: 1.6 }, 2.9)
        .fromTo('.w-bubble', { opacity: 0, scale: 0, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1, stagger: 0.09, duration: 0.4 }, 2.9)
        .fromTo('.w-fill', { scaleY: 0.02, transformOrigin: '50% 100%' }, { scaleY: 1, duration: 1.6 }, 3.1);
      leave('.wk-2', 4.9);
      enter('.wk-3', 5.3);
      line
        .fromTo('.w-cup', { rotation: -50, scale: 0.8, transformOrigin: '50% 50%' }, { rotation: 0, scale: 1, duration: 1.7 }, 5.3)
        .fromTo('.w-heart', { opacity: 0, scale: 0.1, transformOrigin: '50% 55%' }, { opacity: 1, scale: 1, duration: 1.2 }, 5.9);
      leave('.wk-3', 7.5);
      enter('.wk-4', 7.9);
      line.to({}, { duration: 0.5 });
    }, root);
    return () => {
      scene.revert();
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [still, lang]);

  return (
    <main ref={root} className="wake" data-still={still || undefined}>
      <button className="button-quiet wake-skip" onClick={finishWake}>{t('skipIntro')}</button>
      <div className="wake-pin">
        <section className="wk-1">
          <Bean />
          <h1 className="display">{t('wake1')}</h1>
          {!still && <p className="eyebrow">{t('scrollDown')} ↓</p>}
        </section>
        <section className="wk-2"><PourOver /><h2 className="display">{t('wake2')}</h2></section>
        <section className="wk-3"><Cup /><h2 className="display">{t('wake3')}</h2></section>
        <section className="wk-4">
          <h2 className="display">{BRAND.headline[lang].map((x) => <span key={x} className="block">{x}</span>)}</h2>
          {/* Tabbing here from the top jumps to the end, where it can be seen. */}
          <button className="button-primary mt-10 px-14! text-xl" onFocus={() => !still && window.scrollTo(0, document.documentElement.scrollHeight)} onClick={finishWake}>{t('play')}</button>
        </section>
      </div>
    </main>
  );
}

function Bean() {
  const side = (left: boolean) => `M200 20C${left ? '90 20 40 150 40 280 40 410 90 540' : '310 20 360 150 360 280 360 410 310 540'} 200 540 160 460 250 380 215 280 180 180 240 110 200 20Z`;
  return (
    <svg viewBox="-160 -20 720 600" aria-hidden="true">
      <defs>
        <radialGradient id="w-l" cx="0.3" cy="0.3" r="0.9"><stop offset="0" stopColor="#a8683f" /><stop offset="0.5" stopColor="#6d3a1e" /><stop offset="1" stopColor="#2e150a" /></radialGradient>
        <radialGradient id="w-r" cx="0.65" cy="0.35" r="0.9"><stop offset="0" stopColor="#8d5230" /><stop offset="0.5" stopColor="#5d3019" /><stop offset="1" stopColor="#270f06" /></radialGradient>
        <radialGradient id="w-g"><stop offset="0" stopColor="#ffd58a" /><stop offset="0.45" stopColor="#f0a44e" stopOpacity="0.75" /><stop offset="1" stopColor="#f0a44e" stopOpacity="0" /></radialGradient>
      </defs>
      <circle className="w-glow" cx="200" cy="280" r="300" fill="url(#w-g)" />
      <path className="w-left" d={side(true)} fill="url(#w-l)" />
      <path className="w-right" d={side(false)} fill="url(#w-r)" />
    </svg>
  );
}

const BUBBLES = [[232, 236, 9], [268, 228, 13], [310, 234, 10], [352, 229, 12], [380, 238, 7], [292, 220, 7], [334, 219, 8], [252, 246, 6]] as const;
function PourOver() {
  return (
    <svg viewBox="60 -30 480 640" aria-hidden="true">
      <defs>
        <linearGradient id="w-water" x1="0" x2="1"><stop offset="0" stopColor="#dfe9ea" stopOpacity="0.4" /><stop offset="0.5" stopColor="#ffffff" /><stop offset="1" stopColor="#c6d6d9" stopOpacity="0.5" /></linearGradient>
        <linearGradient id="w-clay" x1="0" x2="1"><stop offset="0" stopColor="#fffaf1" /><stop offset="0.6" stopColor="#ecdcc5" /><stop offset="1" stopColor="#cfb596" /></linearGradient>
        <linearGradient id="w-coffee" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#7c3f1d" /><stop offset="1" stopColor="#32150a" /></linearGradient>
        <radialGradient id="w-soil" cy="0.2"><stop offset="0" stopColor="#8f5a35" /><stop offset="1" stopColor="#3d1e10" /></radialGradient>
        <clipPath id="w-jug"><path d="M190 400C150 470 140 520 150 575Q152 590 170 590H430Q448 590 450 575C460 520 450 470 410 400Z" /></clipPath>
      </defs>
      <rect className="w-stream" x="294" y="-30" width="12" height="262" rx="6" fill="url(#w-water)" stroke="#a9bcc0" strokeWidth="0.75" />
      <ellipse className="w-bed" cx="300" cy="246" rx="108" ry="26" fill="url(#w-soil)" />
      {BUBBLES.map(([x, y, r]) => <circle key={x} className="w-bubble" cx={x} cy={y} r={r} fill="#c08a5c" stroke="#f0d3ae" strokeWidth="1.5" />)}
      <path d="M150 210Q300 268 450 210L342 360H258Z" fill="url(#w-clay)" />
      <path d="M205 246 272 352M252 256 288 352M348 256 312 352M395 246 328 352" stroke="#b99c7a" strokeWidth="2.5" opacity="0.6" fill="none" />
      <rect x="200" y="358" width="200" height="16" rx="8" fill="url(#w-clay)" />
      <g clipPath="url(#w-jug)"><rect className="w-fill" x="130" y="450" width="340" height="150" fill="url(#w-coffee)" /></g>
      <path d="M190 378V400C150 470 140 520 150 575Q152 590 170 590H430Q448 590 450 575C460 520 450 470 410 400V378" fill="none" stroke="var(--line)" strokeWidth="4" strokeLinejoin="round" />
    </svg>
  );
}

function Cup() {
  return (
    <svg viewBox="0 0 640 560" aria-hidden="true">
      <defs>
        <radialGradient id="w-plate"><stop offset="0.7" stopColor="#4a2714" /><stop offset="1" stopColor="#7d4a2a" /></radialGradient>
        <radialGradient id="w-crema"><stop offset="0" stopColor="#d99a58" /><stop offset="0.65" stopColor="#b86f33" /><stop offset="1" stopColor="#5f2d12" /></radialGradient>
        <filter id="w-soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="2.2" /></filter>
      </defs>
      <circle cx="290" cy="280" r="272" fill="url(#w-plate)" />
      <g className="w-cup">
        <path d="M455 215C590 190 610 330 462 330" fill="none" stroke="#8a5433" strokeWidth="38" strokeLinecap="round" />
        <circle cx="290" cy="280" r="196" fill="#8a5433" />
        <circle cx="290" cy="280" r="176" fill="url(#w-crema)" />
        <g className="w-heart" fill="#fff6e6" filter="url(#w-soft)">
          <path d="M290 412C205 345 172 292 186 236 200 184 266 176 290 226 314 176 380 184 394 236 408 292 375 345 290 412Z" />
          <path d="M290 372C240 330 218 292 226 258 236 228 276 226 290 258 304 226 344 228 354 258 362 292 340 330 290 372Z" fill="none" stroke="#c98a4b" strokeWidth="7" opacity="0.65" />
        </g>
      </g>
    </svg>
  );
}
