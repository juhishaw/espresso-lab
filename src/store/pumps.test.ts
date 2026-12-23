import { beforeEach, expect, it } from 'vitest';
import { DRINK_IDS, DRINKS, layersOf, stack } from '../model/drinks';
import { FLAVOUR_IDS, MAX_PUMPS, noPumps, sweetness, totalPumps } from '../model/flavours';
import { useOrder } from './useOrder';

beforeEach(() => useOrder.getState().setDrink('latte'));

it('lets you mix one of every syrup and more', () => {
  FLAVOUR_IDS.forEach((id) => useOrder.getState().setPump(id, 2));
  expect(totalPumps(useOrder.getState().pumps)).toBe(12);
  useOrder.getState().setPump('vanilla', 3);
  expect(totalPumps(useOrder.getState().pumps)).toBe(MAX_PUMPS);
});

it('goes back to the house recipe', () => {
  useOrder.getState().setDrink('icedMocha');
  useOrder.getState().setPump('vanilla', 3);
  useOrder.getState().resetPumps();
  expect(useOrder.getState().pumps).toEqual({ ...noPumps(), ...DRINKS.icedMocha.pumps });
});

it('rates the sweetness', () => {
  expect([0, 10, 20, 21].map(sweetness)).toEqual(['none', 'light', 'sweet', 'heavy']);
});

it('never overflows a cup, even at the limit', () => {
  for (const id of DRINK_IDS) {
    const d = DRINKS[id];
    for (let n = 0; n <= d.build.length; n++) {
      const top = stack(layersOf(d, n, { grams: 36, crema: [170, 100, 45] }, 20, { ...noPumps(), caramel: MAX_PUMPS }), d.vessel, d.temperature === 'cold').at(-1);
      expect(top!.from + top!.height).toBeLessThanOrEqual(1);
    }
  }
});
