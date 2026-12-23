/** The last page of an order: one enormous word, and what the guest made of it. */
import type { StringKey } from '../i18n/strings';
import { useT } from '../i18n/useT';
import { scoreDrink, type ShotResult } from '../model/scoring';
import { useAction } from '../store/director';
import { guestAt, useGuest } from '../store/useGuest';
import { useLab } from '../store/useLab';
import { useRelax } from '../store/useRelax';
import { useOrder } from '../store/useOrder';
import { nextOrder } from '../store/workflow';
import { DRINKS } from '../model/drinks';
import { Notes } from './Head';
import { Hearts } from './quick';

export const verdictKey = (r: ShotResult): StringKey => (r.godShot ? 'v_god' : r.verdict === 'under' ? 'v_sour' : r.verdict === 'over' ? 'v_bitter' : 'v_balanced');

export function VerdictWord() {
  const t = useT();
  const result = useLab((s) => s.result);
  const relaxed = useRelax((s) => s.on);
  return result && <h2 id="station-title" className="verdict-word display rise">{t(relaxed ? 'enjoy' : verdictKey(result))}</h2>;
}

export function VerdictStrip() {
  const t = useT();
  const lang = useLab((s) => s.lang);
  const result = useLab((s) => s.result);
  const { visit, reaction } = useGuest();
  const { drink, milkResult, closeUp } = useOrder();
  const relaxed = useRelax((s) => s.on);
  const busy = useAction((s) => s.action === 'serve');
  if (!result || !reaction) return null;
  const score = scoreDrink(result.score, milkResult?.score ?? null);
  return (
    <section id="controls" tabIndex={-1} aria-labelledby="station-title" className="panel verdict-strip outline-none">
      <figure className="rise">
        <blockquote className="quote">“{relaxed ? t('relaxThanks') : reaction.line[lang]}”</blockquote>
        <figcaption className="mt-2 flex flex-wrap items-center gap-3"><span className="eyebrow text-soft">{guestAt(visit).name[lang]}</span>{!relaxed && <Hearts n={reaction.hearts} />}</figcaption>
      </figure>
      <div className="rise">
        <p className="mb-1 text-soft">{t('servedTitle', { drink: DRINKS[drink].name[lang] })}</p>
        <Notes label={t('tastesOf')} items={result.notes.flavours.map((f) => f[lang])} />
      </div>
      <div className="rise flex items-end justify-between gap-4">
        {!relaxed && <p className="leading-none"><span className="eyebrow block text-soft">{t('score')}</span><span className="display steady text-6xl">{score}</span></p>}
        {reaction.tip > 0 ? <p className="tag text-2xl"><span className="sr-only">{t('tipLeft', { n: reaction.tip })}</span><span aria-hidden="true">₹{reaction.tip}</span></p> : !relaxed && <p className="text-soft">{t('noTip')}</p>}
      </div>
      <div className="moves flex gap-2">
        <button className="button-primary flex-1 px-3!" aria-disabled={busy} onClick={() => !busy && nextOrder()}>{t('another')}</button>
        <button className="button-quiet flex-1 px-3!" onClick={() => useOrder.setState({ closeUp: !closeUp })}>{t(closeUp ? 'seeGuest' : 'seeCup')}</button>
      </div>
    </section>
  );
}
