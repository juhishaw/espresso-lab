import { useT } from '../../i18n/useT';
import { DRINKS } from '../../model/drinks';
import { FLAVOUR_IDS, FLAVOURS, MAX_PUMPS, totalPumps, totalSugar } from '../../model/flavours';
import { useLab } from '../../store/useLab';
import { useOrder } from '../../store/useOrder';
import { pump } from '../../store/workflow';
import { Icon } from '../icons';

export function FlavourPanel() {
  const t = useT();
  const lang = useLab((s) => s.lang);
  const { drink, pumps } = useOrder();
  const house = Object.entries(DRINKS[drink].pumps ?? {});
  const full = totalPumps(pumps) >= MAX_PUMPS;
  return (
    <div>
      <p className="leading-snug text-soft">
        {house.length ? t('houseRecipe', { list: house.map(([id, n]) => `${FLAVOURS[id as keyof typeof FLAVOURS].name[lang]} × ${n}`).join(', ') }) : t('noSyrup')}
      </p>
      <ul className="mt-2 divide-y divide-edge">
        {FLAVOUR_IDS.map((id) => {
          const name = FLAVOURS[id].name[lang];
          return (
            <li key={id} className="flex items-center gap-3 py-2">
              <span className="h-9 w-1.5 shrink-0 outline outline-edge" style={{ background: FLAVOURS[id].colour }} aria-hidden="true" />
              <span className="flex-1 leading-tight">
                <span className="block font-semibold">{name}</span>
                <span className="block text-sm text-soft">{FLAVOURS[id].why[lang]}</span>
              </span>
              <span className="flex items-center">
                <button className="icon-button border-transparent! bg-transparent! aria-disabled:opacity-40" aria-disabled={pumps[id] === 0} onClick={() => pumps[id] > 0 && pump(id, -1)} aria-label={t('removePump', { name })}><Icon name="minus" /></button>
                <span className="steady w-5 text-center text-lg font-semibold">{pumps[id]}</span>
                <button className="icon-button border-transparent! bg-transparent! aria-disabled:opacity-40" aria-disabled={full} onClick={() => !full && pump(id, 1)} aria-label={t('addPump', { name })}><Icon name="plus" /></button>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="steady mt-2" role="status">{t('sugar', { pumps: totalPumps(pumps), grams: totalSugar(pumps) })}</p>
    </div>
  );
}
