import { useT } from '../i18n/useT';
import { useAction } from '../store/director';
import { useLab } from '../store/useLab';
import { stationsFor, useOrder } from '../store/useOrder';

/** Where you are in the order, as numbered steps. Any step can be revisited, except in the middle of a job. */
export function StationRail() {
  const t = useT();
  const { station, drink, frothing, goTo } = useOrder();
  const phase = useLab((s) => s.phase);
  const action = useAction((s) => s.action);
  const busy = frothing || phase === 'brewing' || phase === 'draining' || ['grind', 'tamp', 'lock'].includes(action);
  return (
    <nav aria-label={t('stations')}>
      <ol className="flex gap-0.5">
        {stationsFor(drink).map((s, i) => {
          const here = s === station;
          return (
            <li key={s}>
              <button
                aria-current={here ? 'step' : undefined}
                aria-disabled={busy && !here}
                aria-label={`${i + 1} ${t(`station_${s}`)}`}
                title={t(`station_${s}`)}
                onClick={() => !busy && goTo(s)}
                className={`steady grid size-8 place-items-center rounded-full text-sm ${here ? 'bg-accent font-semibold text-accent-ink' : 'text-soft hover:bg-raised'}`}
              >
                {i + 1}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
