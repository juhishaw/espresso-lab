/** The barista says hello, asks your name, then asks how you would like to spend your time. */
import { useState } from 'react';
import { useT } from '../i18n/useT';
import { startChill } from '../store/useBrew';
import { NAME_LENGTH, useHost } from '../store/useHost';
import { setRelax } from '../store/useRelax';
import { Head } from './Head';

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

  return (
    <section id="controls" tabIndex={-1} aria-labelledby="station-title" className="panel outline-none">
      <figure key={stage} className="rise">
        <figcaption className="eyebrow mb-2 text-soft">{t('introYour')}</figcaption>
        <blockquote className="quote">“{says}”</blockquote>
      </figure>
      <Head title={t(stage === 'name' ? 'yourName' : 'introChoose')} />
      {stage === 'name' ? (
        <form className="flex flex-1 flex-col gap-2" onSubmit={(e) => { e.preventDefault(); meet(draft); }}>
          <input
            className="name-field w-full"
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
          <p id="name-note" className="text-sm text-soft">{t('nameNote')}</p>
          <div className="moves mt-auto grid"><button className="button-primary">{t(draft.trim() ? 'thatsMe' : 'skipName')}</button></div>
        </form>
      ) : (
        <>
          <div className="rise">
            {([['chill', 'chillLine', startChill], ['handsOn', 'handsOnLine', () => useHost.setState({ stage: 'in', chill: false })], ['relaxChoice', 'relaxLine', () => { setRelax(true); useHost.setState({ stage: 'in', chill: false }); }]] as const).map(([name, line, go]) => (
              <button key={name} className="option flex w-full items-center justify-between gap-3 py-2.5 lg:py-4" onClick={go}>
                <span>
                  <span className="display block text-2xl lg:text-4xl">{t(name)}</span>
                  <span className="mt-1 block text-soft">{t(line)}</span>
                </span>
                <span aria-hidden="true" className="display text-3xl">→</span>
              </button>
            ))}
          </div>
          <button className="link self-start" onClick={() => { setDraft(''); useHost.setState({ stage: 'name' }); }}>{name ? t('notYou', { name }) : t('addName')}</button>
        </>
      )}
    </section>
  );
}
