import type { StringKey } from '../../i18n/strings';
import { useT } from '../../i18n/useT';
import { BEANS } from '../../model/beans';
import { cremaColour, toCss } from '../../model/coffeeColour';
import { DRINKS, layersOf, type BuildStep } from '../../model/drinks';
import { FLAVOUR_IDS, FLAVOURS, PUMP_ML, totalPumps } from '../../model/flavours';
import { MILKS } from '../../model/milk';
import { scoreDrink } from '../../model/scoring';
import { useLab } from '../../store/useLab';
import { useOrder } from '../../store/useOrder';
import { ArtChoice } from '../ArtChoice';
import { DrinkGlyph } from '../DrinkGlyph';
import { Icon } from '../icons';
import { Fact } from '../parts';
import { BeanFacts, BeanMark } from './BeansPanel';

/** The drink so far, as layers. Shared with the no-3D view. */
export function useLayers() {
  const telemetry = useLab((s) => s.telemetry);
  const { drink, built, milkState, pumps } = useOrder();
  return layersOf(DRINKS[drink], built, { grams: telemetry.yield, crema: cremaColour(telemetry) }, milkState.foam, pumps);
}

export function BuildPanel() {
  const t = useT();
  const lang = useLab((s) => s.lang);
  const grams = useLab((s) => s.result?.yield ?? 0);
  const { drink: id, built, pumps, milkState } = useOrder();
  const drink = DRINKS[id];
  if (built >= drink.build.length) return <Served />;

  const amount: Partial<Record<BuildStep, string>> = {
    water: t('ml', { n: drink.water }),
    tonic: t('ml', { n: drink.water }),
    milk: t('ml', { n: drink.milk }),
    espresso: t('grams', { n: grams }),
    art: t('ml', { n: Math.round((drink.milk * milkState.foam) / 100) }),
    foam: t('ml', { n: Math.round((drink.milk * milkState.foam) / 100) }),
  };
  return (
    <div>
      <p className="leading-snug">{drink.why[lang]}</p>
      <ol className="mt-3">
        {totalPumps(pumps) > 0 && <Step done current={false} label={t('step_syrup')} amount={t('ml', { n: totalPumps(pumps) * PUMP_ML })} />}
        {drink.build.map((step, i) => (
          <Step key={step} done={i < built} current={i === built} label={t(`step_${step}`)} amount={amount[step]} />
        ))}
      </ol>
      {drink.build.includes('art') && <div className="border-t border-edge pt-3"><ArtChoice /></div>}
    </div>
  );
}

function Step({ done, current, label, amount }: { done: boolean; current: boolean; label: string; amount?: string }) {
  const t = useT();
  return (
    <li aria-current={current ? 'step' : undefined} className="flex min-h-11 items-center gap-3 border-t border-edge">
      <span className={`grid size-5 place-items-center rounded-full border ${done ? 'border-accent text-accent' : current ? 'border-ink' : 'border-line'}`}>
        {done && <Icon name="check" size={13} />}
      </span>
      <span className={`flex-1 ${current ? 'font-semibold' : 'text-soft'}`}>
        {label}
        {done && <span className="sr-only"> ({t('stepDone')})</span>}
      </span>
      <span className="steady text-soft">{amount}</span>
    </li>
  );
}

/** The finished drink: what is in the glass, how it scored, and notes on the bean. */
function Served() {
  const t = useT();
  const { lang, result } = useLab();
  const { drink: id, milk, milkResult, pumps } = useOrder();
  const layers = useLayers();
  if (!result) return null;
  const drink = DRINKS[id];
  const bean = BEANS[result.recipe.bean];
  const [a, b, c] = result.notes.flavours.map((f) => f[lang]) as [string, string, string];
  const syrups = FLAVOUR_IDS.filter((f) => pumps[f] > 0).map((f) => `${FLAVOURS[f].name[lang]} × ${pumps[f]}`);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <DrinkGlyph drink={drink} layers={layers} iced={drink.build.includes('ice')} className="h-36 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="leading-none">
            <span className="block text-sm text-soft">{t('score')}</span>
            <span className="steady text-4xl font-semibold">{scoreDrink(result.score, milkResult?.score ?? null)}</span>
          </p>
          <ul className="mt-2 space-y-0.5 text-sm">
            {[...layers].reverse().map((l) => (
              <li key={l.kind} className="flex items-center gap-2">
                <span className="size-3 shrink-0 outline outline-line" style={{ background: toCss(l.colour) }} />
                {t((l.kind === 'blend' && drink.milk === 0 ? 'layer_shaken' : `layer_${l.kind}`) as StringKey)}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <section className="border-t border-edge pt-3">
        <h3 className="text-sm text-soft">{t('beanNotes')}</h3>
        <div className="mt-1 flex items-center gap-3">
          <BeanMark colour={bean.colour} />
          <div className="leading-tight">
            <p className="font-display text-xl">{bean.name[lang]}</p>
            <p className="text-soft">{bean.region[lang]}, {t('roast')}: {bean.roastName[lang]}</p>
          </div>
        </div>
        <p className="mt-2 leading-snug">{bean.about[lang]}</p>
        <BeanFacts bean={bean} />
      </section>

      <section className="border-t border-edge pt-3">
        <h3 className="text-sm text-soft">{t('inThisCup')}</h3>
        <p className="mt-1 leading-snug">{t(result.verdict)}. {t('notesOf', { a, b, c })} {result.notes.comment[lang]}</p>
        <p className="mt-2 leading-snug"><strong>{t('nextShot')}: </strong>{t(`tip_${result.tip}`)}</p>
        <dl className="mt-2 space-y-1">
          <Fact label={t('station_espresso')}>{result.recipe.dose} g, {result.yield} g, {result.time} s</Fact>
          {milkResult && <Fact label={t('station_milk')}>{MILKS[milk].name[lang]}, {milkResult.temperature.toFixed(0)} °C, {t('foam')} {milkResult.foam.toFixed(0)}%</Fact>}
          {syrups.length > 0 && <Fact label={t('station_flavour')}>{syrups.join(', ')}</Fact>}
        </dl>
      </section>
    </div>
  );
}
