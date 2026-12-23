import type { StringKey } from '../../i18n/strings';
import { useT } from '../../i18n/useT';
import { COLD, DRINKS, HOT, layersOf, type DrinkId } from '../../model/drinks';
import { noPumps } from '../../model/flavours';
import { useLab } from '../../store/useLab';
import { useOrder } from '../../store/useOrder';
import { chooseDrink } from '../../store/workflow';
import { ArtChoice } from '../ArtChoice';
import { DrinkGlyph } from '../DrinkGlyph';

/** How the menu picture of a drink looks: a textbook version. */
const portrait = (id: DrinkId) => {
  const drink = DRINKS[id];
  const foam = drink.foam ? (drink.foam.min + drink.foam.max) / 2 : 0;
  return layersOf(drink, drink.build.length, { grams: 36, crema: [176, 116, 62] }, foam, { ...noPumps(), ...drink.pumps });
};

export function DrinkPanel() {
  const t = useT();
  const lang = useLab((s) => s.lang);
  const chosen = useOrder((s) => s.drink);
  const drink = DRINKS[chosen];

  const group = (label: StringKey, ids: DrinkId[]) => (
    <div role="group" aria-label={t(label)}>
      <h3 className="mb-1 font-semibold text-soft">{t(label)}</h3>
      <div className="grid grid-cols-3 gap-1">
        {ids.map((id) => (
          <button key={id} className="option flex flex-col items-center px-1 pt-2 pb-1.5" aria-pressed={id === chosen} onClick={() => chooseDrink(id)}>
            <DrinkGlyph drink={DRINKS[id]} layers={portrait(id)} iced={DRINKS[id].build.includes('ice')} className="h-14" />
            <span className="mt-1 flex min-h-9 items-center text-center text-[0.9375rem] leading-tight">{DRINKS[id].name[lang]}</span>
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-3">
      {group('hot', HOT)}
      {group('cold', COLD)}
      {drink.build.includes('art') && <div className="border-t border-edge pt-3"><ArtChoice small /></div>}
      <div className="border-t border-edge pt-3">
        <p className="font-display text-xl">{drink.name[lang]}</p>
        <p className="mt-1 leading-snug">{drink.what[lang]} <span className="text-soft">{drink.why[lang]}</span></p>
      </div>
    </div>
  );
}
