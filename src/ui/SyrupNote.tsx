/** How much syrup is in, how sweet that makes the cup, and one button to undo it all. */
import { useT } from '../i18n/useT';
import { DRINKS } from '../model/drinks';
import { FLAVOUR_IDS, MAX_PUMPS, sweetness, totalPumps, totalSugar } from '../model/flavours';
import { useOrder } from '../store/useOrder';

/** `short` keeps it to one line, for the small panel. */
export function SyrupNote({ short = false }: { short?: boolean }) {
  const t = useT();
  const { drink, pumps, resetPumps } = useOrder();
  const house = DRINKS[drink].pumps;
  const changed = FLAVOUR_IDS.some((id) => pumps[id] !== (house?.[id] ?? 0));
  const total = totalPumps(pumps);
  const grams = totalSugar(pumps);
  return (
    <div className={`flex items-center justify-between gap-3 ${short ? '-mt-1.5 min-h-7 @xs:mt-0.5 @xs:min-h-9' : 'mt-2 min-h-11'}`}>
      <p className={`steady leading-snug ${short ? 'text-sm whitespace-nowrap @xs:text-base' : ''}`} role="status">
        {short ? t(`short_${total >= MAX_PUMPS ? 'full' : sweetness(grams)}`, { n: total }) : (
          <>{total > 0 && t('sugar', { pumps: total, grams })} {t(total >= MAX_PUMPS ? 'cupFull' : `sweet_${sweetness(grams)}`)}</>
        )}
      </p>
      {changed && <button className={`button-quiet shrink-0 ${short ? 'min-h-7! px-3! py-0.5! text-sm! @xs:min-h-9!' : ''}`} onClick={resetPumps}>{t(house ? 'backToRecipe' : 'clearSyrups')}</button>}
    </div>
  );
}
