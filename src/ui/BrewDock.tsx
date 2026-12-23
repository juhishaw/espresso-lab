/** The dock at the brew bar. Same idea as the espresso one: a question, a cue, and one main button. */
import { enableSound } from '../audio/hiss';
import { useT } from '../i18n/useT';
import { blendOf, GRADES, MAX_SPICES, METHOD_IDS, METHODS, SPICE_IDS, SPICES, type Run } from '../model/brew';
import { beginBrew, chooseMethod, closeBrewBar, finishStep, setAuto, startStep, stepNow, toggleSpice, useBrew } from '../store/useBrew';
import { useHost } from '../store/useHost';
import { useLab } from '../store/useLab';
import { useOrder } from '../store/useOrder';
import { Icon } from './icons';
import { Cue, Verdict } from './quick';
import { SideTabs } from './SideTabs';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function BrewDock() {
  const t = useT();
  const lang = useLab((s) => s.lang);
  const brew = useBrew();
  const { method, step: at, auto, busy, result, spices } = brew;
  const { chill, name } = useHost();
  const blend = blendOf(spices);
  const spec = METHODS[method];
  const step = stepNow(brew);
  const title = at < 0 ? t('brewTitle') : step ? step.name[lang] : t('servedTitle', { drink: spec.name[lang] });

  return (
    <section id="controls" tabIndex={-1} aria-labelledby="station-title" className="dock glass outline-none">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 id="station-title" className="font-display text-[1.5rem] leading-tight">{title}</h2>
        {step && (
          <p className="flex items-center gap-3 text-soft">
            <span className="steady">{t('stepOf', { n: at + 1, total: spec.steps.length })}</span>
            {!chill && <button className="link" onClick={() => chooseMethod(method)}>{t('leaveBrew')}</button>}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-3 @3xl:grid @3xl:grid-cols-[minmax(0,1fr)_14rem] @3xl:items-end @3xl:gap-6">
        <div key={at} className="rise min-w-0">
          {at < 0 ? <Choose /> : step ? <Work /> : chill ? (
            <div className="space-y-1 leading-snug">
              {blend && <p className="text-xl font-semibold">{blend.name[lang]}</p>}
              <p>{spec.tastes[lang]} {blend?.adds[lang]}</p>
              <p className="text-soft">{name ? t('nextCupName', { name }) : t('nextCup')}</p>
            </div>
          ) : result && <Verdict title={blend ? blend.name[lang] : spec.name[lang]} score={result.score}>{(result.tip ?? spec.tastes)[lang]} {blend?.adds[lang]}</Verdict>}
        </div>
        <div className="moves flex gap-2 @3xl:static @3xl:m-0 @3xl:flex-col-reverse @3xl:bg-transparent @3xl:p-0">
          {chill ? (
            <>
              <button className="button-primary flex-1 px-3! @3xl:flex-none" onClick={() => setAuto(false)}>{t('letMeTry')}</button>
              <button className="button-quiet flex-1 px-3! leading-tight @3xl:flex-none" onClick={closeBrewBar}>{t('leaveChill')}</button>
            </>
          ) : at < 0 ? (
            <>
              <button className="button-primary flex-1 px-3! @3xl:flex-none" onClick={() => beginBrew(false)}>{t('byHand')}</button>
              <button className="button-quiet flex-1 px-3! @3xl:flex-none" onClick={() => beginBrew(true)}>{t('autoPilot')}</button>
            </>
          ) : step ? (
            <>
              {busy && step.run && !auto && step.act !== 'grind' ? (
                <button className="button-primary flex-1 px-3! @3xl:flex-none" onClick={finishStep}>{t('stop')}</button>
              ) : (
                <button className="button-primary flex-1 px-3! @3xl:flex-none" aria-disabled={busy || auto} onClick={() => !auto && startStep()}>{auto ? t('watching') : busy ? t('working') : step.pick && !spices.length ? t('plain') : step.go[lang]}</button>
              )}
              <button className="button-quiet flex-1 px-3! @3xl:flex-none" onClick={() => setAuto(!auto)}>{t(auto ? 'takeOver' : 'autoPilot')}</button>
            </>
          ) : (
            <>
              <button className="button-primary flex-1 px-3! @3xl:flex-none" onClick={() => chooseMethod(method)}>{t('brewAnother')}</button>
              <button className="button-quiet flex-1 px-3! @3xl:flex-none" onClick={closeBrewBar}>{t('toEspressoBar')}</button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function Choose() {
  const t = useT();
  const lang = useLab((s) => s.lang);
  const method = useBrew((s) => s.method);
  return (
    <div>
      <SideTabs side="brew" onSide={(side) => { if (side !== 'brew') { useOrder.setState({ menuSide: side }); closeBrewBar(); } }} />
      <div role="group" aria-label={t('brewers')} className="grid grid-cols-2 gap-1 @2xl:grid-cols-4">
        {METHOD_IDS.map((id) => (
          <button key={id} className="option flex flex-col justify-start px-3 py-2 leading-tight" aria-pressed={id === method} onClick={() => chooseMethod(id)}>
            <span className="block font-semibold">{METHODS[id].name[lang]}</span>
            <span className="block text-sm text-soft">{METHODS[id].line[lang]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

const reading = (run: Run, value: number, unit: string) => (run.unit === 's' ? clock(value) : `${Math.floor(value)} ${unit}`);

function Work() {
  const t = useT();
  const lang = useLab((s) => s.lang);
  const sound = useLab((s) => s.sound);
  const brew = useBrew();
  const { busy, value, grade, auto } = brew;
  const step = stepNow(brew)!;
  const { run } = step;
  const show = (v: number) => run && reading(run, v, t(`unit_${run.unit}`));
  const grinding = step.act === 'grind';
  return (
    <div className="space-y-2">
      {busy && run && (grinding
        ? <Meter label={t('grinding', { size: GRADES[grade]!.name[lang] })} value={show(value)!} share={value / run.target} />
        : <Cue goal={show(run.target)!} share={value / (run.target - run.slack * 0.4)} active={!auto} calm={auto} readings={[show(value)!]} />)}
      {grinding && !busy && <Grades />}
      {step.pick && <SpiceShelf />}
      <p className="max-w-[65ch] leading-snug">{step.why[lang]}</p>
      {grinding && !sound && (
        <button className="link" onClick={() => { enableSound(true); useLab.getState().setSound(true); }}><Icon name="soundOn" size={17} />{t('hearGrinder')}</button>
      )}
    </div>
  );
}

function SpiceShelf() {
  const lang = useLab((s) => s.lang);
  const { spices, busy, auto } = useBrew();
  const full = spices.length >= MAX_SPICES;
  const blend = blendOf(spices);
  return (
    <div>
      <div role="group" aria-label={stepNow()?.name[lang]} className="grid grid-cols-2 gap-1 @lg:grid-cols-4">
        {SPICE_IDS.map((id) => {
          const inside = spices.includes(id);
          const off = busy || auto || (full && !inside);
          return <button key={id} className="option min-h-11 border-line! px-2 text-center! font-semibold aria-pressed:border-accent! aria-disabled:opacity-50" aria-pressed={inside} aria-disabled={off} onClick={() => !off && toggleSpice(id)}>{SPICES[id].name[lang]}</button>;
        })}
      </div>
      {blend && <p role="status" className="rise mt-1.5 leading-snug" key={blend.name.en}><strong className="font-semibold">{blend.name[lang]}.</strong> {blend.adds[lang]}</p>}
    </div>
  );
}

function Grades() {
  const t = useT();
  const lang = useLab((s) => s.lang);
  const { grade, auto } = useBrew();
  return (
    <div>
      <div role="group" aria-label={t('grind')} className="grid grid-cols-5 gap-1">
        {GRADES.map((g, i) => (
          <button key={i} className="option flex min-h-11 flex-col items-center gap-1 px-0.5 py-1.5 text-center! text-sm leading-tight" aria-pressed={i === grade} onClick={() => !auto && useBrew.setState({ grade: i })}>
            <Speck size={1.1 + i * 0.75} />
            {g.name[lang]}
          </button>
        ))}
      </div>
      <p className="mt-1 text-sm text-soft">{GRADES[grade]!.like[lang]}</p>
    </div>
  );
}

/** A pinch of coffee at this grind. */
const Speck = ({ size }: { size: number }) => (
  <svg viewBox="0 0 48 16" className="h-4 w-12 text-accent" aria-hidden="true">
    {Array.from({ length: Math.round(46 / size) }, (_, i) => <circle key={i} cx={5 + ((i * 17.3) % 38)} cy={3 + ((i * 7.1) % 10)} r={size * 0.8} fill="currentColor" />)}
  </svg>
);

function Meter({ label, value, share }: { label: string; value: string; share: number }) {
  return (
    <div className="rounded border-2 border-line px-4 py-2.5">
      <div className="flex items-baseline justify-between gap-4"><p role="status" className="text-xl font-semibold">{label}</p><p className="steady text-xl font-semibold">{value}</p></div>
      <div className="mt-2 h-2 bg-raised" aria-hidden="true"><div className="h-full bg-accent" style={{ width: `${Math.min(100, share * 100)}%` }} /></div>
    </div>
  );
}
