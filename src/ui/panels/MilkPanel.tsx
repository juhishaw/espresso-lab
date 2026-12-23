import { useT } from '../../i18n/useT';
import { DRINKS } from '../../model/drinks';
import { MILK_IDS, MILK_TEMPERATURE, MILKS } from '../../model/milk';
import { setWand } from '../../store/milkRunner';
import { useLab } from '../../store/useLab';
import { useOrder } from '../../store/useOrder';
import { Switch } from '../parts';

export function MilkPanel() {
  const t = useT();
  const lang = useLab((s) => s.lang);
  const { drink: id, milk, milkState, milkResult, frothing, wand, assisted, setMilk, setAssisted } = useOrder();
  const drink = DRINKS[id];
  const foam = drink.foam ?? { min: 0, max: 0 };
  const hot = drink.temperature === 'hot';

  return (
    <div className="space-y-4">
      <div role="group" aria-label={t('milkType')}>
        <div className="grid grid-cols-4 gap-1">
          {MILK_IDS.map((m) => (
            <button key={m} className="option min-h-11 text-center!" aria-pressed={m === milk} disabled={frothing} onClick={() => setMilk(m)}>
              {MILKS[m].name[lang]}
            </button>
          ))}
        </div>
        <p className="mt-2 leading-snug text-soft">{MILKS[milk].why[lang]}</p>
      </div>

      <div className="space-y-4 border-t border-edge pt-4">
        {hot && (
          <Bar label={t('milkTemp')} value={milkState.temperature} max={80} zone={[MILK_TEMPERATURE.min, MILK_TEMPERATURE.max]} text={`${milkState.temperature.toFixed(0)} °C`} hint={t('target', MILK_TEMPERATURE)} />
        )}
        <Bar label={t('foam')} value={milkState.foam} max={60} zone={[foam.min, foam.max]} text={`${milkState.foam.toFixed(0)}%`} hint={t('target', foam)} />
        <Bar label={t('texture')} value={milkState.silk * 100} max={100} zone={[45, 100]} text={t(milkState.silk >= 0.45 ? 'silky' : 'coarse')} />
      </div>

      {frothing && !assisted && (
        <div role="group" aria-label={t('wand')} className="grid grid-cols-2 gap-2">
          {(['stretch', 'swirl'] as const).map((w) => (
            <button key={w} className="option min-h-12 border-line! text-center! font-semibold aria-pressed:border-accent!" aria-pressed={wand === w} onClick={() => setWand(w)}>
              {t(w)}
            </button>
          ))}
        </div>
      )}
      {milkResult ? (
        <div className="flex items-start justify-between gap-4 border-t border-edge pt-3">
          <p className="leading-snug">{t(`milk_${milkResult.tip}`)}</p>
          <p className="text-right leading-none">
            <span className="block text-sm text-soft">{t('score')}</span>
            <span className="steady text-4xl font-semibold">{milkResult.score}</span>
          </p>
        </div>
      ) : (
        <div className="border-t border-edge pt-1">
          <Switch label={t('assisted')} hint={t('assistedHint')} on={assisted} onChange={setAssisted} />
        </div>
      )}
    </div>
  );
}

/** A reading with its target zone marked on the same scale. */
function Bar({ label, value, max, zone, text, hint }: { label: string; value: number; max: number; zone: [number, number]; text: string; hint?: string }) {
  const share = (n: number) => `${Math.min(100, (n / max) * 100)}%`;
  return (
    <div>
      <p className="flex items-baseline justify-between">
        <span>{label} {hint && <span className="text-sm text-soft">{hint}</span>}</span>
        <span className="steady text-lg font-semibold">{text}</span>
      </p>
      <div className="relative mt-1.5 h-2.5" aria-hidden="true">
        <span className="absolute inset-x-0 top-1/2 h-px bg-line" />
        <span className="absolute inset-y-0 border-x border-accent bg-raised" style={{ left: share(zone[0]), width: share(zone[1] - zone[0]) }} />
        <span className="absolute top-1/2 left-0 h-1 -translate-y-1/2 bg-accent" style={{ width: share(value) }} />
      </div>
    </div>
  );
}
