/** The short version of each station: only what you need to decide right now. */
import { useState, type ReactNode } from 'react';
import { useT } from '../i18n/useT';
import { BEAN_IDS, BEANS } from '../model/beans';
import { COLD, DRINKS, HOT, layersOf, type DrinkId } from '../model/drinks';
import { FLAVOUR_IDS, FLAVOURS, MAX_PUMPS, noPumps, totalPumps } from '../model/flavours';
import { MILK_IDS, MILKS } from '../model/milk';
import { scoreDrink } from '../model/scoring';
import { frothMode, setWand } from '../store/milkRunner';
import { isServed, useGuest } from '../store/useGuest';
import { openBrewBar } from '../store/useBrew';
import { useLab } from '../store/useLab';
import { useOrder } from '../store/useOrder';
import { chooseBean, chooseDrink, pump } from '../store/workflow';
import { ArtChoice } from './ArtChoice';
import { DrinkGlyph } from './DrinkGlyph';
import { Icon } from './icons';
import { BeanMark } from './panels/BeansPanel';
import { OrderPicker } from './OrderPicker';
import { SideTabs } from './SideTabs';
import { RecipeSlider, UseStart } from './panels/EspressoPanel';

/** How the menu picture of a drink looks: a textbook version. */
const portrait = (id: DrinkId) => {
  const drink = DRINKS[id];
  const foam = drink.foam ? (drink.foam.min + drink.foam.max) / 2 : 0;
  return layersOf(drink, drink.build.length, { grams: 36, crema: [176, 116, 62] }, foam, { ...noPumps(), ...drink.pumps });
};

export function QuickDrink() {
  const t = useT();
  const lang = useLab((s) => s.lang);
  const chosen = useOrder((s) => s.drink);
  const [asking, setAsking] = useState(false);
  const side = useOrder((s) => s.menuSide) ?? DRINKS[chosen].temperature;
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <SideTabs side={side} onSide={(s) => (s === 'brew' ? openBrewBar() : useOrder.setState({ menuSide: s }))} />
        <button className="link" aria-haspopup="dialog" onClick={() => setAsking(true)}>{t('changeOrder')}</button>
      </div>
      {asking && <OrderPicker onClose={() => setAsking(false)} />}
      <div role="group" aria-label={t(side)} className="grid grid-cols-3 gap-1 @lg:grid-cols-6">
        {(side === 'hot' ? HOT : COLD).map((id) => (
          <button key={id} className="option flex flex-col items-center px-1 pt-1.5 pb-1" aria-pressed={id === chosen} onClick={() => chooseDrink(id)}>
            <DrinkGlyph drink={DRINKS[id]} layers={portrait(id)} iced={DRINKS[id].build.includes('ice')} className="glyph h-11 lg:h-14" />
            <span className="flex min-h-9 items-center text-center text-[0.9375rem] leading-tight">{DRINKS[id].name[lang]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function QuickBeans() {
  const t = useT();
  const lang = useLab((s) => s.lang);
  const chosen = useLab((s) => s.recipe.bean);
  return (
    <div>
      <div role="group" aria-label={t('station_beans')} className="grid grid-cols-2 gap-1 @lg:grid-cols-3">
        {BEAN_IDS.map((id) => (
          <button key={id} className="option flex items-center gap-2 px-2 py-1.5" aria-pressed={id === chosen} onClick={() => chooseBean(id)}>
            <BeanMark colour={BEANS[id].colour} />
            <span className="min-w-0 leading-tight">
              <span className="block truncate font-semibold">{BEANS[id].name[lang]}</span>
              <span className="block truncate text-sm text-soft">{BEANS[id].roastName[lang]}</span>
            </span>
          </button>
        ))}
      </div>
      <p className="mt-1.5 leading-snug">{t('tastesOf')} {BEANS[chosen].flavours.map((f) => f[lang]).join(', ')}.</p>
    </div>
  );
}

export function QuickEspresso() {
  const t = useT();
  const phase = useLab((s) => s.phase);
  const result = useLab((s) => s.result);
  const shot = useLab((s) => s.telemetry);
  const goal = useLab((s) => s.recipe.dose * 2);
  if (phase === 'idle')
    return (
      <div className="grid items-center gap-x-5 @lg:grid-cols-[minmax(0,1fr)_auto]">
        <RecipeSlider name="grind" unit="µm" spokenUnit="micron" ends={['grindFine', 'grindCoarse']} />
        <UseStart />
      </div>
    );
  if (phase === 'done' && result)
    return (
      <Verdict title={result.godShot ? t('godShot') : t(result.verdict)} score={result.score}>
        {t(`tip_${result.tip}`)}
      </Verdict>
    );
  // Coffee keeps dripping after the pump stops, so the cue comes a little early.
  return <Cue goal={`${goal.toFixed(0)} g`} share={shot.yield / (goal - 2)} active={phase === 'brewing'} readings={[`${shot.time.toFixed(1)} s`, `${shot.yield.toFixed(1)} g`]} />;
}

export function QuickMilk() {
  const t = useT();
  const lang = useLab((s) => s.lang);
  const { drink, milk, milkState, milkResult, frothing, wand, assisted, setMilk } = useOrder();
  const foam = DRINKS[drink].foam ?? { min: 0, max: 0 };
  if (frothing) {
    const steam = frothMode() === 'steam';
    return (
      <div className="space-y-2">
        <Cue
          goal={steam ? '60 °C' : `${t('foam')} ${foam.min + 5}%`}
          share={steam ? milkState.temperature / 58 : milkState.foam / (foam.min + 5)}
          active
          readings={[...(steam ? [`${milkState.temperature.toFixed(0)} °C`] : []), `${t('foam')} ${milkState.foam.toFixed(0)}%`]}
        />
        {!assisted && (
          <div role="group" aria-label={t('wand')} className="grid grid-cols-2 gap-2">
            {(['stretch', 'swirl'] as const).map((w) => (
              <button key={w} className="option min-h-11 border-line! text-center! font-semibold aria-pressed:border-accent!" aria-pressed={wand === w} onClick={() => setWand(w)}>{t(w)}</button>
            ))}
          </div>
        )}
      </div>
    );
  }
  if (milkResult) return <Verdict title={MILKS[milk].name[lang]} score={milkResult.score}>{t(`milk_${milkResult.tip}`)}</Verdict>;
  return (
    <div>
      <div role="group" aria-label={t('milkType')} className="grid grid-cols-4 gap-1">
        {MILK_IDS.map((m) => (
          <button key={m} className="option min-h-11 px-1 text-center!" aria-pressed={m === milk} onClick={() => setMilk(m)}>{MILKS[m].name[lang]}</button>
        ))}
      </div>
      <p className="mt-1.5 leading-snug">{MILKS[milk].why[lang]}</p>
    </div>
  );
}

export function QuickFlavour() {
  const t = useT();
  const lang = useLab((s) => s.lang);
  const pumps = useOrder((s) => s.pumps);
  const full = totalPumps(pumps) >= MAX_PUMPS;
  return (
    <ul className="grid grid-cols-2 gap-x-2 @xs:gap-x-4 @lg:grid-cols-3">
      {FLAVOUR_IDS.map((id) => {
        const name = FLAVOURS[id].name[lang];
        return (
          <li key={id} className="flex items-center gap-0.5 @xs:gap-2">
            <span className="hidden h-6 w-1.5 shrink-0 outline @xs:block outline-edge" style={{ background: FLAVOURS[id].colour }} aria-hidden="true" />
            <span className="min-w-0 flex-1 text-sm leading-tight font-semibold @xs:text-[0.9375rem]">{name}</span>
            <button className="icon-button w-7! min-w-7! @xs:w-auto! @xs:min-w-8! border-transparent! bg-transparent! aria-disabled:opacity-40" aria-disabled={pumps[id] === 0} onClick={() => pumps[id] > 0 && pump(id, -1)} aria-label={t('removePump', { name })}><Icon name="minus" size={17} /></button>
            <span className="steady w-3 text-center text-lg font-semibold">{pumps[id]}</span>
            <button className="icon-button w-7! min-w-7! @xs:w-auto! @xs:min-w-8! border-transparent! bg-transparent! aria-disabled:opacity-40" aria-disabled={full} onClick={() => !full && pump(id, 1)} aria-label={t('addPump', { name })}><Icon name="plus" size={17} /></button>
          </li>
        );
      })}
    </ul>
  );
}

export function QuickBuild() {
  const t = useT();
  const lang = useLab((s) => s.lang);
  const result = useLab((s) => s.result);
  const { station, drink, built, milkResult } = useOrder();
  const reaction = useGuest((s) => s.reaction);
  const spec = DRINKS[drink];
  if (isServed({ station, drink, built }) && result) {
    return (
      <Verdict title={reaction ? <Hearts n={reaction.hearts} /> : t('tasting')} score={scoreDrink(result.score, milkResult?.score ?? null)}>
        {reaction && (reaction.tip > 0 ? t('tipLeft', { n: reaction.tip }) : t('noTip'))}
        {' '}{t('notesOf', { a: result.notes.flavours[0][lang], b: result.notes.flavours[1][lang], c: result.notes.flavours[2][lang] })}
      </Verdict>
    );
  }
  return (
    <div className="space-y-2">
      <ol className="flex flex-wrap gap-x-4 gap-y-1">
        {spec.build.map((step, i) => (
          <li key={step} aria-current={i === built ? 'step' : undefined} className={`flex items-center gap-1.5 ${i === built ? 'font-semibold' : 'text-soft'}`}>
            {i < built ? <Icon name="check" size={16} /> : <span className="steady text-sm">{i + 1}</span>}
            {t(`step_${step}`)}{i < built && <span className="sr-only"> ({t('stepDone')})</span>}
          </li>
        ))}
      </ol>
      {spec.build.includes('art') ? <ArtChoice small /> : <p className="leading-snug">{spec.why[lang]}</p>}
    </div>
  );
}

export function Hearts({ n }: { n: number }) {
  const t = useT();
  return (
    <span className="flex gap-1">
      <span className="sr-only">{t('hearts', { n })}</span>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} width="24" height="22" viewBox="0 0 24 22" aria-hidden="true" className="text-accent">
          <path d="M12 20 3.300 11.300a5.200 5.200 0 0 1 7.400-7.400L12 5.200l1.300-1.300a5.200 5.200 0 0 1 7.400 7.400Z" fill={i <= n ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.600" strokeLinejoin="round" />
        </svg>
      ))}
    </span>
  );
}

export function Verdict({ title, score, children }: { title: ReactNode; score: number; children: ReactNode }) {
  const t = useT();
  return (
    <div className="flex items-center justify-between gap-5">
      <div className="min-w-0">
        <p className="text-lg font-semibold">{title}</p>
        <p className="leading-snug">{children}</p>
      </div>
      <p className="shrink-0 text-right leading-none">
        <span className="block text-sm text-soft">{t('score')}</span>
        <span className="steady text-4xl font-semibold">{score}</span>
      </p>
    </div>
  );
}

/** The stopper: says what to wait for, then lights up when it is time. */
export function Cue({ goal, share, active, calm, readings }: { goal: string; share: number; active: boolean; calm?: boolean; readings: string[] }) {
  const t = useT();
  const due = share >= 1;
  return (
    <div className={`rounded border-2 px-4 py-2.5 ${due && active ? 'border-accent bg-accent text-accent-ink' : 'border-line'}`}>
      <div className="flex items-baseline justify-between gap-4">
        <p role="status" className="text-xl font-semibold">{calm ? t('until', { goal }) : !active ? t('finishing') : due ? t('stopNow') : t('waitFor', { goal })}</p>
        <p className="steady flex gap-4 text-xl font-semibold">{readings.map((r, i) => <span key={i}>{r}</span>)}</p>
      </div>
      <div className="mt-2 h-2 bg-raised" aria-hidden="true"><div className={`h-full ${due && active ? 'bg-accent-ink' : 'bg-accent'}`} style={{ width: `${Math.min(100, share * 100)}%` }} /></div>
    </div>
  );
}
