/** Page layout: the bar fills the window, and a small dock at the bottom holds the next decision. */
import { lazy, Suspense, useEffect } from 'react';
import { BRAND } from './brand';
import { useT } from './i18n/useT';
import { useLab } from './store/useLab';
import { Announcer } from './ui/Announcer';
import { useBrew } from './store/useBrew';
import { BrewDock } from './ui/BrewDock';
import { Dock } from './ui/Dock';
import { Guest } from './ui/Guest';
import { Intro } from './ui/Intro';
import { useHost } from './store/useHost';
import { Header } from './ui/Header';
import { SceneStage } from './ui/SceneStage';

const LatteArt = lazy(() => import('./latte/LatteArt'));

export function App() {
  const t = useT();
  const brewing = useBrew((s) => s.active);
  const hello = useHost((s) => s.stage !== 'in');
  const { theme, lang, latteOpen } = useLab();

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.lang = lang;
    document.title = BRAND.name[lang];
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', getComputedStyle(root).getPropertyValue('--page').trim());
  }, [theme, lang]);

  return (
    <>
      <a href="#controls" className="button-primary sr-only z-50 focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:grid focus:place-items-center focus:px-6">
        {t('skip')}
      </a>
      <Header />
      <main className="relative h-dvh min-h-[17rem] overflow-hidden">
        <SceneStage />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-linear-to-b from-page to-transparent" aria-hidden="true" />
        {hello ? <Intro /> : brewing ? <BrewDock /> : <><Guest /><Dock /></>}
      </main>
      <Announcer />
      {latteOpen && (
        <Suspense fallback={null}>
          <LatteArt />
        </Suspense>
      )}
    </>
  );
}
