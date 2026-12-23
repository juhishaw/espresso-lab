/** Three faces: dialling in, watching the shot, and reading the result. */
import { useId, type CSSProperties } from 'react';
import type { LessonId } from '../../i18n/lessons';
import type { StringKey } from '../../i18n/strings';
import { useT } from '../../i18n/useT';
import { BEANS } from '../../model/beans';
import { RECIPE_LIMITS } from '../../model/extraction';
import { useAction } from '../../store/director';
import { useLab } from '../../store/useLab';
import { useOrder } from '../../store/useOrder';
import { Switch } from '../parts';
import { Telemetry } from '../Telemetry';

export function EspressoPanel() {
  const phase = useLab((s) => s.phase);
  if (phase === 'idle') return <Dials />;
  return (
    <div className="space-y-4">
      {phase === 'done' && <ShotReport />}
      <Telemetry />
    </div>
  );
}

function Dials() {
  const t = useT();
  const { recipe, autoStop, setRecipe, setAutoStop } = useLab();
  const teach = useOrder((s) => s.teach);
  const busy = useAction((s) => s.action !== 'idle');
  return (
    <fieldset disabled={busy}>
      <div className="mb-3 border-b border-edge pb-3"><UseStart /></div>
      <RecipeSlider name="grind" unit="µm" spokenUnit="micron" ends={['grindFine', 'grindCoarse']} />
      <RecipeSlider name="dose" unit="g" spokenUnit="gram" digits={1} />
      <RecipeSlider name="temperature" unit="°C" spokenUnit="celsius" digits={1} />
      <RecipeSlider name="pressure" unit="bar" spokenUnit="bar" digits={1} />
      <div className="mt-1 border-t border-edge pt-1">
        <Switch
          label={t('preInfusion')}
          hint={t('preInfusionHint')}
          on={recipe.preInfusion}
          onChange={(preInfusion) => {
            setRecipe({ preInfusion });
            teach('preInfusion');
          }}
        />
        <Switch label={t('autoStop')} hint={t('autoStopHint')} on={autoStop} onChange={setAutoStop} />
      </div>
    </fieldset>
  );
}

/** The roaster's suggestion for this bean, one tap away. */
export function UseStart() {
  const t = useT();
  const { recipe, lang, setRecipe } = useLab();
  const busy = useAction((s) => s.action !== 'idle');
  const bean = BEANS[recipe.bean];
  const atStart = recipe.grind === bean.start.grind && recipe.temperature === bean.start.temperature;
  return (
    <div className="flex items-center justify-between gap-3">
      <p className="max-w-[17rem] leading-snug text-soft">{t('roasterSays', { bean: bean.name[lang], ...bean.start })}</p>
      <button
        type="button"
        className="button-quiet shrink-0"
        disabled={atStart || busy}
        onClick={() => {
          setRecipe(bean.start);
          useOrder.getState().setPrepped(false);
        }}
      >
        {t('useStart')}
      </button>
    </div>
  );
}

type NumericSetting = keyof typeof RECIPE_LIMITS & LessonId;

export function RecipeSlider({ name, unit, spokenUnit, digits = 0, ends }: { name: NumericSetting; unit: string; spokenUnit: StringKey; digits?: number; ends?: [StringKey, StringKey] }) {
  const t = useT();
  const id = useId();
  const value = useLab((s) => s.recipe[name]);
  const setRecipe = useLab((s) => s.setRecipe);
  const busy = useAction((s) => s.action !== 'idle');
  const { min, max, step } = RECIPE_LIMITS[name];
  // Offset by half a thumb so the fill always ends under the thumb's centre.
  // In the roaster's range for this bean, or the usual one for the bar.
  const { start } = BEANS[useLab((s) => s.recipe.bean)];
  const ideal = name === 'grind' ? Math.abs(value - start.grind) <= 12 : name === 'temperature' ? Math.abs(value - start.temperature) <= 1 : name === 'dose' ? Math.abs(value - 18) <= 0.5 : Math.abs(value - 9) <= 0.5;
  const share = (value - min) / (max - min);
  const fill = `calc(${share * 100}% + ${(0.5 - share) * 18}px)`;

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="eyebrow text-soft">{t(name)}</label>
        <output htmlFor={id} className="display steady text-3xl whitespace-nowrap lg:text-4xl">
          {value.toFixed(digits)} <span className="font-body text-sm tracking-normal text-soft">{unit}</span>
        </output>
      </div>
      <input
        id={id}
        type="range"
        disabled={busy}
        data-ideal={ideal}
        className="slider"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ '--fill': fill } as CSSProperties}
        aria-valuetext={`${value.toFixed(digits)} ${t(spokenUnit)}`}
        onChange={(e) => {
          setRecipe({ [name]: Number(e.target.value) });
          useOrder.getState().teach(name);
          // Grind and dose are fixed once the puck is made, so changing them means a new one.
          if (name === 'grind' || name === 'dose') useOrder.getState().setPrepped(false);
        }}
      />
      {ends && (
        <div className="-mt-2 mb-1 flex justify-between text-sm text-soft" aria-hidden="true">
          <span>{t(ends[0])}</span>
          <span>{t(ends[1])}</span>
        </div>
      )}
    </div>
  );
}

/** Extraction range shown on the gauge, in percent. */
const GAUGE = { min: 14, max: 26 };

export function ShotReport() {
  const t = useT();
  const result = useLab((s) => s.result);
  const lang = useLab((s) => s.lang);
  if (!result) return null;
  const [a, b, c] = result.notes.flavours.map((f) => f[lang]) as [string, string, string];
  const position = Math.min(100, Math.max(0, ((result.extraction - GAUGE.min) / (GAUGE.max - GAUGE.min)) * 100));

  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <h3 className="display text-3xl">
          {t(result.verdict)}
          {result.godShot && <span className="mt-1 block w-fit border border-accent px-2 py-0.5 font-body text-sm font-semibold text-accent">{t('godShot')}</span>}
        </h3>
        <p className="text-right leading-none">
          <span className="block text-sm text-soft">{t('score')}</span>
          <span className="steady text-4xl font-semibold">{result.score}</span>
        </p>
      </div>
      <div className="mt-3" role="img" aria-label={t('gaugeLabel', { value: result.extraction })}>
        <p className="steady text-sm text-soft">{t('extraction')} {result.extraction}%</p>
        {/* 18–22% sits at one third to two thirds of a 14–26% scale. */}
        <div className="relative my-2.5 grid h-1 grid-cols-3 gap-0.5">
          <span className="bg-line" />
          <span className="bg-accent" />
          <span className="bg-line" />
          <span className="absolute top-1/2 h-4 w-1 -translate-1/2 bg-ink outline-2 outline-page" style={{ left: `${position}%` }} />
        </div>
        <p className="grid grid-cols-3 text-center text-sm">
          {(['sour', 'sweet', 'bitter'] as const).map((taste, i) => (
            <span key={taste} className={['under', 'balanced', 'over'][i] === result.verdict ? 'font-semibold' : 'text-soft'}>{t(taste)}</span>
          ))}
        </p>
      </div>
      <p className="mt-3 leading-snug">{t('notesOf', { a, b, c })} <span className="text-soft">{result.notes.comment[lang]}</span></p>
      <p className="mt-2 leading-snug"><strong>{t('nextShot')}: </strong>{t(`tip_${result.tip}`)}</p>
    </div>
  );
}
