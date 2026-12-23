/** Page layout: a slim top bar, the stage like a product photo, and the words and controls beside it. */
import { lazy, Suspense, useEffect } from 'react';
import { BRAND } from './brand';
import { useT } from './i18n/useT';
import { useBrew } from './store/useBrew';
import { isServed, useGuest } from './store/useGuest';
import { useHost } from './store/useHost';
import { useLab } from './store/useLab';
import { useWake } from './store/useWake';
import { useColour } from './store/useShop';
import { useOrder } from './store/useOrder';
import { Announcer } from './ui/Announcer';
import { BrewDock } from './ui/BrewDock';
import { Dock } from './ui/Dock';
import { Header } from './ui/Header';
import { Intro } from './ui/Intro';
import { Quip } from './ui/Quip';
import { RelaxBar } from './ui/RelaxBar';
import { SceneStage } from './ui/SceneStage';
import { VerdictStrip, VerdictWord } from './ui/Verdict';

const Wake = lazy(() => import('./ui/Wake'));
const LatteArt = lazy(() => import('./latte/LatteArt'));

export function App() {
  const t = useT();
  const brewing = useBrew((s) => s.active);
  const hello = useHost((s) => s.stage !== 'in');
  const { theme, lang, latteOpen } = useLab();
  const waking = useWake((s) => s.showing);
  const wall = useColour('walls');
  const served = useOrder(isServed);
  const tasted = useGuest((s) => !!s.reaction);
  const ordering = useOrder((s) => s.station === 'drink');
  const verdict = !hello && !brewing && served && tasted;
  const home = hello || (!brewing && ordering);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.lang = lang;
    root.style.setProperty('--wall', wall);
    document.title = BRAND.name[lang];
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', getComputedStyle(root).getPropertyValue('--page').trim());
  }, [theme, lang, wall]);

  if (waking) return <Suspense fallback={null}><Wake /></Suspense>;
  return (
    <div className="shell">
      <a href="#controls" className="button-primary sr-only z-50 focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:grid focus:place-items-center focus:px-6">
        {t('skip')}
      </a>
      <Header />
      <main className="layout" data-verdict={verdict || undefined}>
        {verdict && <VerdictWord />}
        <div className="stage">
          {home && (
            <p className="headline display rise">{BRAND.headline[lang].map((line) => <span key={line}>{line}</span>)}</p>
          )}
          <SceneStage />
          <Quip />
          <RelaxBar />
        </div>
        {hello ? <Intro /> : brewing ? <BrewDock /> : verdict ? <VerdictStrip /> : <Dock />}
      </main>
      <Announcer />
      {latteOpen && (
        <Suspense fallback={null}>
          <LatteArt />
        </Suspense>
      )}
    </div>
  );
}
