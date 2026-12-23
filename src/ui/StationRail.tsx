import { useT } from '../i18n/useT';
import type { DrinkId } from '../model/drinks';
import { useAction } from '../store/director';
import { useLab } from '../store/useLab';
import { stationsFor, useOrder, type Station } from '../store/useOrder';

/** Section numbers: the order is 00, and the espresso covers two, first the grinding and then the pull. */
export function sectionNo(station: Station, drink: DrinkId, pulling: boolean): string {
  const stations = stationsFor(drink);
  const i = stations.indexOf(station);
  return String(i <= 1 ? i : i === 2 ? (pulling ? 3 : 2) : i + 1).padStart(2, '0');
}

/** Where you are in the order, as numbered steps. Any step can be revisited, except in the middle of a job. */
export function StationRail() {
  const t = useT();
  const { station, drink, frothing, goTo } = useOrder();
  const phase = useLab((s) => s.phase);
  const action = useAction((s) => s.action);
  const busy = frothing || phase === 'brewing' || phase === 'draining' || ['grind', 'tamp', 'lock'].includes(action);
  return (
    <nav aria-label={t('stations')}>
      <ol className="flex">
        {stationsFor(drink).map((s) => {
          const here = s === station;
          // One stop, two sections: grinding, then pulling.
          const no = s === 'espresso' ? '02–03' : sectionNo(s, drink, false);
          return (
            <li key={s}>
              <button
                aria-current={here ? 'step' : undefined}
                aria-disabled={busy && !here}
                aria-label={`${no} ${t(`station_${s}`)}`}
                title={t(`station_${s}`)}
                onClick={() => !busy && goTo(s)}
                className={`steady min-h-8 min-w-7 border-b-2 px-1 text-xs ${here ? 'border-accent font-bold text-ink' : 'border-transparent text-soft hover:text-ink'}`}
              >
                {no}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
