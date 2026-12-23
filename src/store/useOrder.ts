/** The drink being made: which station you are at, and what has been done so far. */
import { create } from 'zustand';
import type { LessonId } from '../i18n/lessons';
import type { ShapeName } from '../latte/guides';
import { DRINKS, type DrinkId } from '../model/drinks';
import { MAX_PUMPS, noPumps, totalPumps, type FlavourId, type Pumps } from '../model/flavours';
import { freshMilk, type MilkId, type MilkResult, type MilkState, type Wand } from '../model/milk';
import { clamp } from '../model/extraction';

export type Station = 'drink' | 'beans' | 'espresso' | 'milk' | 'flavour' | 'build';

interface OrderState {
  station: Station;
  drink: DrinkId;
  /** The puck is ground, tamped and locked in. */
  prepped: boolean;
  milk: MilkId;
  milkState: MilkState;
  frothing: boolean;
  wand: Wand;
  /** Assisted: the barista decides when to stretch, swirl and stop. */
  assisted: boolean;
  milkResult: MilkResult | null;
  pumps: Pumps;
  /** Pattern the barista will pour on hot milk drinks. */
  art: ShapeName;
  /** Build steps finished. */
  built: number;
  /** Looking down into the finished cup instead of at the guest. */
  closeUp: boolean;
  /** The menu being looked at, if it is not the one the chosen drink is on. */
  menuSide: 'hot' | 'cold' | null;
  /** What the lesson card is explaining. */
  lesson: LessonId;

  goTo: (station: Station) => void;
  setDrink: (drink: DrinkId) => void;
  setPrepped: (prepped: boolean) => void;
  setMilk: (milk: MilkId) => void;
  setAssisted: (on: boolean) => void;
  setPump: (flavour: FlavourId, count: number) => void;
  /** Back to the house recipe, which is no syrup for a plain drink. */
  resetPumps: () => void;
  teach: (lesson: LessonId) => void;
  /** Throw away everything after the shot, because the shot is being pulled again. */
  resetDrink: () => void;
}

const fresh = () => ({ milkState: freshMilk(), milkResult: null, frothing: false, wand: 'stretch' as Wand, built: 0 });
const FIRST_LESSON: Record<Station, LessonId> = {
  drink: 'drink', beans: 'beans', espresso: 'espresso', milk: 'milk', flavour: 'flavour', build: 'build',
};

export const useOrder = create<OrderState>()((set) => ({
  station: 'drink',
  drink: 'cappuccino',
  prepped: false,
  milk: 'whole',
  assisted: true,
  art: 'heart',
  closeUp: false,
  menuSide: null,
  pumps: noPumps(),
  lesson: 'drink',
  ...fresh(),

  goTo: (station) => set({ station, lesson: FIRST_LESSON[station] }),
  setDrink: (drink) => set({ drink, menuSide: null, pumps: { ...noPumps(), ...DRINKS[drink].pumps }, ...fresh() }),
  setPrepped: (prepped) => set({ prepped }),
  setMilk: (milk) => set({ milk, ...fresh() }),
  setAssisted: (assisted) => set({ assisted }),
  setPump: (flavour, count) => 
    set((s) => {
      const room = MAX_PUMPS - totalPumps(s.pumps) + s.pumps[flavour];
      return { pumps: { ...s.pumps, [flavour]: clamp(count, 0, room) }, built: 0 };
    }),
  resetPumps: () => set((s) => ({ pumps: { ...noPumps(), ...DRINKS[s.drink].pumps }, built: 0 })),
  teach: (lesson) => set({ lesson }),
  resetDrink: () => set(fresh()),
}));

/** The stations this drink passes through. Drinks without milk skip the frother. */
export const stationsFor = (drink: DrinkId): Station[] =>
  DRINKS[drink].milk > 0
    ? ['drink', 'beans', 'espresso', 'milk', 'flavour', 'build']
    : ['drink', 'beans', 'espresso', 'flavour', 'build'];
