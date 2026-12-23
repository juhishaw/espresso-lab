import { useState, type ReactNode } from 'react';
import { enableSound } from '../audio/hiss';
import { BRAND } from '../brand';
import { useT } from '../i18n/useT';
import { useGuest } from '../store/useGuest';
import { startChill, useBrew } from '../store/useBrew';
import { useHost } from '../store/useHost';
import { useOrder } from '../store/useOrder';
import { useLab } from '../store/useLab';
import { Icon } from './icons';
import { Leaderboard } from './Leaderboard';
import { Modal } from './Modal';

/** The name, the tip jar, and one menu for everything else. */
export function Header() {
  const t = useT();
  const { theme, lang, sound, setTheme, setLang, setSound } = useLab();
  const tips = useGuest((s) => s.tips);
  // Only between drinks, so nothing is left half made.
  const between = useOrder((s) => s.station === 'drink');
  const canChill = useHost((s) => s.stage === 'in' && !s.chill) && between;
  const brewing = useBrew((s) => s.active && s.step >= 0 && !s.result);
  const [open, setOpen] = useState<'menu' | 'board' | null>(null);

  const row = (label: string, icon: ReactNode, onClick: () => void, language?: 'en' | 'hi') => (
    <button className="option flex min-h-12 w-full items-center gap-3 px-3 font-semibold" onClick={onClick} lang={language}>
      <span className="grid w-6 place-items-center">{icon}</span>
      {label}
    </button>
  );
  return (
    <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-3 px-3 pt-3 sm:px-5 lg:px-6 lg:pt-4">
      <h1 className="site-name font-display text-xl leading-tight sm:text-2xl" style={{ color: 'var(--stage-ink)' }}>{BRAND.name[lang]}</h1>
      <div className="flex items-center gap-2">
        {tips > 0 && <p key={tips} className="tip-jar glass rise steady whitespace-nowrap grid h-11 place-items-center px-3 font-semibold">{t('tips', { n: tips })}</p>}
        <button className="icon-button" aria-haspopup="dialog" aria-label={t('menu')} onClick={() => setOpen('menu')}><Icon name="list" /></button>
      </div>
      {open === 'menu' && (
        <Modal label={t('menu')} onClose={() => setOpen(null)} className="w-[min(21rem,calc(100vw-1.5rem))] rounded-md border border-edge bg-page p-0">
          <div className="p-3">
            <div className="mb-1 flex items-center justify-between pl-3">
              <h2 className="font-display text-2xl">{t('menu')}</h2>
              <button className="icon-button" onClick={() => setOpen(null)} aria-label={t('close')}><Icon name="close" /></button>
            </div>
            {canChill && !brewing && row(t('chill'), <Icon name="right" />, () => { setOpen(null); startChill(); })}
            {row(t('bestShots'), <Icon name="list" />, () => setOpen('board'))}
            {row(t('language'), <span aria-hidden="true">{lang === 'en' ? 'हि' : 'EN'}</span>, () => setLang(lang === 'en' ? 'hi' : 'en'), lang === 'en' ? 'hi' : 'en')}
            {row(t(sound ? 'soundOff' : 'soundOn'), <Icon name={sound ? 'soundOn' : 'soundOff'} />, () => {
              enableSound(!sound);
              setSound(!sound);
            })}
            {row(t(theme === 'dark' ? 'themeToLight' : 'themeToDark'), <Icon name={theme === 'dark' ? 'sun' : 'moon'} />, () => setTheme(theme === 'dark' ? 'light' : 'dark'))}
          </div>
        </Modal>
      )}
      {open === 'board' && <Leaderboard onClose={() => setOpen(null)} />}
    </header>
  );
}
