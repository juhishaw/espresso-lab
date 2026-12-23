/** What each button does: the state change plus the barista's action that goes with it. */
import { beginArt, clearArt, placeArt } from '../latte/cupArt';
import type { ShapeName } from '../latte/guides';
import type { BeanId } from '../model/beans';
import { DRINKS, type DrinkId } from '../model/drinks';
import { FLAVOUR_IDS, type FlavourId } from '../model/flavours';
import { scoreDrink } from '../model/scoring';
import { CORNER, perform, walkTo } from './director';
import { startShot } from './shotRunner';
import { useLab } from './useLab';
import { useGuest } from './useGuest';
import { useOrder } from './useOrder';

/** Syrups and coffee art have their own corners. The barista follows the order there. */
export function cornerFor({ station, drink, built }: Pick<ReturnType<typeof useOrder.getState>, 'station' | 'drink' | 'built'>): number {
  if (station === 'flavour') return CORNER.flavour;
  const artAt = DRINKS[drink].build.indexOf('art');
  return station === 'build' && artAt >= 0 && built >= artAt ? CORNER.art : CORNER.main;
}
useOrder.subscribe((order) => walkTo(cornerFor(order)));

export function chooseDrink(drink: DrinkId): void {
  useOrder.getState().setDrink(drink);
  perform('place');
}

export function chooseBean(bean: BeanId): void {
  if (useLab.getState().recipe.bean !== bean) {
    // A new bean means a new shot: the old one no longer matches the order.
    useLab.getState().setRecipe({ bean });
    useLab.getState().dropShot();
    useOrder.getState().resetDrink();
    useOrder.getState().setPrepped(false);
  }
  perform('beans');
}

export function prepare(): void {
  const { teach, setPrepped } = useOrder.getState();
  teach('grinding');
  perform('grind', () => {
    teach('tamping');
    perform('tamp', () => {
      teach('locking');
      perform('lock', () => {
        setPrepped(true);
        teach('ready');
      });
    });
  });
}

export function extract(): void {
  useOrder.getState().resetDrink();
  // The puck is spent once water has gone through it.
  useOrder.getState().setPrepped(false);
  perform('brew');
  startShot();
}

export function pump(flavour: FlavourId, change: 1 | -1): void {
  const { pumps, setPump, teach } = useOrder.getState();
  setPump(flavour, pumps[flavour] + change);
  teach(flavour);
  if (change > 0) perform('pump', undefined, FLAVOUR_IDS.indexOf(flavour));
}

export function buildNext(): void {
  const { drink, built, art, teach } = useOrder.getState();
  const step = DRINKS[drink].build[built];
  if (!step) return;
  if (step === 'art') beginArt(art);
  teach(step === 'milk' ? 'milkPour' : step === 'espresso' ? 'espressoPour' : step);
  perform(step, () => {
    useOrder.setState({ built: built + 1 });
    if (built + 1 === DRINKS[drink].build.length) handOver(art);
  });
}

/** Slide it across the counter. The guest tastes it once it reaches them. */
function handOver(art: ShapeName | null): void {
  useOrder.getState().teach('served');
  perform('serve', () => {
    const { result } = useLab.getState();
    const { drink, milk, pumps, milkResult } = useOrder.getState();
    if (result) useGuest.getState().taste({ drink, milk, pumps, art, bean: result.recipe.bean, verdict: result.verdict, score: scoreDrink(result.score, milkResult?.score ?? null) });
  });
}

/** Finish the drink with a pattern you poured yourself. */
export function serveOwnArt(field: Float32Array): void {
  const { drink } = useOrder.getState();
  placeArt(field);
  useLab.getState().setLatteOpen(false);
  useOrder.setState({ built: DRINKS[drink].build.length });
  handOver(null);
}

export function nextOrder(): void {
  useLab.getState().dropShot();
  useOrder.getState().resetDrink();
  clearArt();
  useGuest.getState().next();
  useOrder.setState({ closeUp: false });
  useOrder.getState().goTo('drink');
}
