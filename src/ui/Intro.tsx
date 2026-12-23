/** The barista says hello, asks your name, then asks how you would like to spend your time. */
import { useState } from 'react';
import { useT } from '../i18n/useT';
import { bubble } from '../scene/guestSpot';
import { startChill } from '../store/useBrew';
import { NAME_LENGTH, useHost } from '../store/useHost';

/** What the barista is saying. Also read out by the Announcer. */
export function useHello(): string {
  const t = useT();
  const { stage, name, back } = useHost();
  if (stage === 'name') return t('introHello');
  return `${name ? t(back ? 'introBack' : 'introMeet', { name }) : t('introMeetNoName')} ${t('introOffer')}`;
}

export function Intro() {
  const t = useT();
  const { stage, name, meet } = useHost();
  const says = useHello();
  const [draft, setDraft] = useState(name);
  bubble.from = 'barista';

  return (
    <>
      <div ref={(el) => void (bubble.el = el)} className="bubble" style={{ transform: 'translate(12px, 72px)' }}>
        <p className="text-sm font-semibold text-soft">{t('barista')}</p>
        <p className="text-lg leading-snug">{says}</p>
      </div>
      <section id="controls" tabIndex={-1} aria-labelledby="station-title" className="dock glass outline-none">
        <h2 id="station-title" className="font-display text-[1.5rem] leading-tight">{t(stage === 'name' ? 'yourName' : 'introChoose')}</h2>
        {stage === 'name' ? (
          <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); meet(draft); }}>
            <div className="flex flex-wrap gap-2">
              <input
                className="name-field min-w-0 flex-[1_1_12rem]"
                aria-labelledby="station-title"
                aria-describedby="name-note"
                autoComplete="given-name"
                autoFocus={matchMedia('(pointer: fine)').matches}
                enterKeyHint="go"
                maxLength={NAME_LENGTH}
                placeholder={t('namePlaceholder')}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
              <button className="button-primary flex-[1_0_9rem]">{t(draft.trim() ? 'thatsMe' : 'skipName')}</button>
            </div>
            <p id="name-note" className="text-sm text-soft">{t('nameNote')}</p>
          </form>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-2 @md:grid-cols-2">
              <button className="option border-line! px-4 py-3" onClick={startChill}>
                <span className="block text-xl leading-tight font-semibold">{t('chill')}</span>
                <span className="block text-soft">{t('chillLine')}</span>
              </button>
              <button className="option border-line! px-4 py-3" onClick={() => useHost.setState({ stage: 'in', chill: false })}>
                <span className="block text-xl leading-tight font-semibold">{t('handsOn')}</span>
                <span className="block text-soft">{t('handsOnLine')}</span>
              </button>
            </div>
            <button className="link justify-self-start" onClick={() => { setDraft(''); useHost.setState({ stage: 'name' }); }}>{name ? t('notYou', { name }) : t('addName')}</button>
          </>
        )}
      </section>
    </>
  );
}
