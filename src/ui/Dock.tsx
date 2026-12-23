/**
 * The dock: the only thing on screen besides the bar. It asks one question at a time.
 * "Why" explains the moment you are in, and "Details" opens everything there is to know.
 */
import { useEffect, useState } from 'react';
import { LESSONS } from '../i18n/lessons';
import type { StringKey } from '../i18n/strings';
import { useT } from '../i18n/useT';
import { DRINKS } from '../model/drinks';
import { useAction } from '../store/director';
import { frothMode, startFroth, stopFroth } from '../store/milkRunner';
import { endShot } from '../store/shotRunner';
import { isServed } from '../store/useGuest';
import { useLab } from '../store/useLab';
import { stationsFor, useOrder } from '../store/useOrder';
import { buildNext, extract, nextOrder, prepare } from '../store/workflow';
import { Icon } from './icons';
import { Modal } from './Modal';
import { BeansPanel } from './panels/BeansPanel';
import { BuildPanel } from './panels/BuildPanel';
import { DrinkPanel } from './panels/DrinkPanel';
import { EspressoPanel } from './panels/EspressoPanel';
import { FlavourPanel } from './panels/FlavourPanel';
import { MilkPanel } from './panels/MilkPanel';
import { QuickBeans, QuickBuild, QuickDrink, QuickEspresso, QuickFlavour, QuickMilk } from './quick';
import { OrderQuote, Ticket } from './Guest';
import { Head } from './Head';
import { sectionNo, StationRail } from './StationRail';

const QUICK = { drink: QuickDrink, beans: QuickBeans, espresso: QuickEspresso, milk: QuickMilk, flavour: QuickFlavour, build: QuickBuild };
const FULL = { drink: DrinkPanel, beans: BeansPanel, espresso: EspressoPanel, milk: MilkPanel, flavour: FlavourPanel, build: BuildPanel };

export function Dock() {
  const t = useT();
  const lang = useLab((s) => s.lang);
  const phase = useLab((s) => s.phase);
  const { station, drink, built, lesson, prepped } = useOrder();
  const [why, setWhy] = useState(false);
  const [details, setDetails] = useState(false);
  const served = isServed({ station, drink, built });
  useEffect(() => setDetails(false), [station]);

  const Quick = QUICK[station];
  const Full = FULL[station];
  const title = served ? t('servedTitle', { drink: DRINKS[drink].name[lang] }) : t(station === 'espresso' && (phase !== 'idle' || prepped) ? 'head_brewing' : `head_${station}`);
  const { title: topic, body } = LESSONS[lesson];
  const pulling = prepped || phase !== 'idle';
  return (
    <section id="controls" tabIndex={-1} aria-labelledby="station-title" className="panel outline-none">
      {station === 'drink' ? (
        <>
          <div className="flex items-center gap-3"><span className="eyebrow">00</span><span className="h-px flex-1 bg-edge" /><StationRail /></div>
          <OrderQuote />
          <h2 id="station-title" className="sr-only">{title}</h2>
        </>
      ) : (
        <Head no={sectionNo(station, drink, pulling)} title={title}><StationRail /></Head>
      )}
      {station !== 'drink' && !served && <Ticket />}
      <div key={station} className="rise"><Quick /></div>
      <div>
        <div className="flex items-center justify-between gap-3">
          <button className="link min-w-0 text-left" aria-expanded={why} onClick={() => setWhy(!why)}>
            <Icon name="info" size={17} />
            <span className="truncate"><span className="sr-only">{t('learning')}: </span>{topic[lang]}</span>
          </button>
          <button className="link shrink-0" aria-haspopup="dialog" onClick={() => setDetails(true)}>{t('details')}</button>
        </div>
        {why && <p key={lesson} className="rise max-w-[65ch] leading-snug text-soft">{body[lang]}</p>}
      </div>
      <Moves served={served} />
      {details && (
        <Modal label={title} onClose={() => setDetails(false)} className="max-h-[min(46rem,calc(100dvh-1.5rem))] w-[min(27rem,calc(100vw-1.5rem))] bg-page p-0">
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-page px-5 pt-4 pb-2">
            <h2 className="display text-3xl">{title}</h2>
            <button className="icon-button shrink-0" onClick={() => setDetails(false)} aria-label={t('close')}><Icon name="close" /></button>
          </div>
          <div className="px-5 pt-1 pb-5"><Full /></div>
        </Modal>
      )}
    </section>
  );
}

interface Move {
  label: StringKey;
  run?: () => void;
}

/** What to press next. One main button, and at most one alternative. */
function Moves({ served }: { served: boolean }) {
  const t = useT();
  const { phase, result, setLatteOpen } = useLab();
  const { station, drink, prepped, frothing, milkResult, built, closeUp, goTo } = useOrder();
  const action = useAction((s) => s.action);
  const spec = DRINKS[drink];
  const stations = stationsFor(drink);
  const next = stations[stations.indexOf(station) + 1];
  const onward: Move = { label: ({ beans: 'toBeans', espresso: 'toEspresso', milk: 'toMilk', flavour: 'toFlavour', build: 'toBuild', drink: 'toBeans' } as const)[next ?? 'build'], run: () => next && goTo(next) };

  let main: Move = onward;
  let other: Move | null = null;
  if (station === 'espresso') {
    if (phase === 'brewing') main = { label: 'stop', run: endShot };
    else if (phase === 'draining') main = { label: 'finishing' };
    else if (phase === 'done') other = { label: 'adjust', run: () => { useLab.getState().dropShot(); useOrder.getState().resetDrink(); goTo('espresso'); } };
    else if (prepped) main = { label: 'extract', run: extract };
    else main = action === 'grind' || action === 'tamp' || action === 'lock' ? { label: 'preparing' } : { label: 'prepare', run: prepare };
  } else if (station === 'milk') {
    const start: Move = { label: frothMode() === 'cold' ? 'whiskMilk' : 'steamMilk', run: startFroth };
    if (frothing) main = { label: 'stopFroth', run: stopFroth };
    else if (milkResult) other = { ...start, label: 'frothAgain' };
    else main = start;
  } else if (station === 'build') {
    if (served) {
      main = action === 'serve' ? { label: 'serving' } : { label: 'another', run: nextOrder };
      if (action !== 'serve') other = { label: closeUp ? 'seeGuest' : 'seeCup', run: () => useOrder.setState({ closeUp: !closeUp }) };
    } else if (!result) main = { label: 'needShot', run: () => goTo('espresso') };
    else if (spec.milk > 0 && !milkResult) main = { label: 'needMilk', run: () => goTo('milk') };
    else if (action !== 'idle' && action !== 'pump') main = { label: 'working' };
    else {
      main = { label: `step_${spec.build[built]!}`, run: buildNext };
      if (spec.build[built] === 'art') other = { label: 'ownPour', run: () => setLatteOpen(true) };
    }
  } else if (station === 'flavour' && !result) main = { label: 'needShot', run: () => goTo('espresso') };

  return (
    <div className="moves flex gap-2">
      {/* aria-disabled instead of disabled, so keyboard focus survives the pause. */}
      <button className="button-primary flex-1 px-3!" aria-disabled={!main.run} onClick={main.run}>{t(main.label)}</button>
      {other && <button className="button-quiet flex-1 px-3!" onClick={other.run}>{t(other.label)}</button>}
    </div>
  );
}
