import { useState, type ReactNode } from 'react';
import { enableSound } from '../audio/hiss';
import { BRAND } from '../brand';
import { useT } from '../i18n/useT';
import { startChill, useBrew } from '../store/useBrew';
import { useGuest } from '../store/useGuest';
import { useHost } from '../store/useHost';
import { useLab } from '../store/useLab';
import { useOrder } from '../store/useOrder';
import { setRelax, useRelax } from '../store/useRelax';
import { useWake } from '../store/useWake';
import { Icon } from './icons';
import { Leaderboard } from './Leaderboard';
import { Modal } from './Modal';
import { Shop } from './Shop';

/** The wordmark, light or dark, the language, and one menu for everything else. */
export function Header() {
  const t = useT();
  const { theme, lang, sound, setTheme, setLang, setSound } = useLab();
  const tips = useGuest((s) => s.tips);
  // Only between drinks, so nothing is left half made.
  const between = useOrder((s) => s.station === 'drink');
  const inside = useHost((s) => s.stage === 'in');
  const chill = useHost((s) => s.chill);
  const brewing = useBrew((s) => s.active && s.step >= 0 && !s.result);
  const relaxed = useRelax((s) => s.on);
  const [open, setOpen] = useState<'menu' | 'board' | 'shop' | null>(null);

  const row = (label: ReactNode, icon: ReactNode, onClick: () => void) => (
    <button className="option flex min-h-12 w-full items-center gap-3 px-3 font-semibold" onClick={onClick}>
      <span className="grid w-6 place-items-center">{icon}</span>
      {label}
    </button>
  );
  return (
    <header className="flex items-center justify-between gap-2 border-b border-edge px-3 py-1 sm:px-6 lg:px-8 lg:py-2.5">
      <h1 className="wordmark">{BRAND.name[lang]}</h1>
      <div className="flex items-center gap-0.5 sm:gap-2">
        {tips > 0 && <button key={tips} className="tag rise steady mr-1 max-[30rem]:hidden!" aria-haspopup="dialog" onClick={() => setOpen('shop')}><span className="sr-only">{t('shop')}: </span>₹{tips}</button>}
        <div role="group" aria-label="Language, भाषा" className="flex">
          {(['en', 'hi'] as const).map((l) => (
            <button key={l} lang={l} aria-pressed={lang === l} onClick={() => setLang(l)} className="min-h-11 min-w-9 px-1.5 text-sm font-semibold text-soft underline-offset-8 aria-pressed:text-ink aria-pressed:underline">{l === 'en' ? 'EN' : 'हिंदी'}</button>
          ))}
        </div>
        <button className="icon-button" aria-label={t(theme === 'dark' ? 'themeToLight' : 'themeToDark')} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}><Icon name={theme === 'dark' ? 'sun' : 'moon'} /></button>
        <button className="icon-button" aria-haspopup="dialog" aria-label={t('menu')} onClick={() => setOpen('menu')}><Icon name="list" /></button>
      </div>
      {open === 'menu' && (
        <Modal label={t('menu')} onClose={() => setOpen(null)} className="w-[min(23rem,calc(100vw-1.5rem))] bg-page p-0">
          <div className="p-5">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="display text-4xl">{t('menu')}</h2>
              <button className="icon-button" onClick={() => setOpen(null)} aria-label={t('close')}><Icon name="close" /></button>
            </div>
            {inside && !chill && between && !brewing && row(t('chill'), <Icon name="right" />, () => { setOpen(null); startChill(); })}
            {row(t(relaxed ? 'relaxOn' : 'relax'), <Icon name="cup" />, () => { setOpen(null); setRelax(!relaxed); })}
            {row(<>{t('shop')} <span className="tag steady">₹{tips}</span></>, <Icon name="plus" />, () => setOpen('shop'))}
            {row(t('bestShots'), <Icon name="list" />, () => setOpen('board'))}
            {row(t(sound ? 'soundOff' : 'soundOn'), <Icon name={sound ? 'soundOn' : 'soundOff'} />, () => {
              enableSound(!sound);
              setSound(!sound);
            })}
            {between && !brewing && row(t('watchIntro'), <Icon name="right" />, () => useWake.setState({ showing: true }))}
          </div>
        </Modal>
      )}
      {open === 'shop' && <Shop onClose={() => setOpen(null)} />}
      {open === 'board' && <Leaderboard onClose={() => setOpen(null)} />}
    </header>
  );
}
