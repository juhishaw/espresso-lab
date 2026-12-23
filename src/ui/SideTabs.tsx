import { useT } from '../i18n/useT';

export type Side = 'hot' | 'cold' | 'brew';
/** Which menu you are looking at: the two espresso ones, or the brew bar. */
export function SideTabs({ side, onSide }: { side: Side; onSide: (side: Side) => void }) {
  const t = useT();
  return (
    <div role="group" aria-label={t('temperatureChoice')} className="mb-1 flex gap-1">
      {(['hot', 'cold', 'brew'] as const).map((s) => (
        <button key={s} className="option min-h-9 px-4 text-center! font-semibold" aria-pressed={s === side} onClick={() => onSide(s)}>{t(s === 'brew' ? 'brewBar' : s)}</button>
      ))}
    </div>
  );
}
