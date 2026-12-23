import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { BRAND } from '../brand';
import { good, GOOD_IDS, SLOTS, STARTER, type GoodId, type Wearing } from '../model/shop';
import { useGuest } from './useGuest';

interface ShopState {
  owned: GoodId[];
  using: Wearing;
  /** Trying things on. */
  open: boolean;
  /** Buys it if it is not yours yet, then puts it to use. False if the tip jar cannot cover it. */
  take: (id: GoodId) => boolean;
}
export const useShop = create<ShopState>()(
  persist(
    (set, get) => ({
      owned: [],
      using: STARTER,
      open: false,
      take: (id) => {
        const { price, slot } = good(id);
        const { owned, using } = get();
        if (price > 0 && !owned.includes(id)) {
          if (!useGuest.getState().spend(price)) return false;
          set({ owned: [...owned, id] });
        }
        set({ using: { ...using, [slot]: id } });
        return true;
      },
    }),
    {
      name: `${BRAND.storageKey}-shop`,
      partialize: ({ owned, using }) => ({ owned, using }),
      // Saved data can be old or hand-edited: keep only real items, in their own slots, that are yours.
      merge: (saved, current) => {
        const s = (saved ?? {}) as { owned?: unknown; using?: Partial<Record<string, unknown>> };
        const owned = Array.isArray(s.owned) ? GOOD_IDS.filter((id) => (s.owned as unknown[]).includes(id)) : [];
        const using = { ...STARTER };
        for (const slot of SLOTS) {
          const id = GOOD_IDS.find((g) => g === s.using?.[slot]);
          if (id && good(id).slot === slot && (good(id).price === 0 || owned.includes(id))) using[slot] = id;
        }
        return { ...current, owned, using };
      },
    },
  ),
);
/** The colour of whatever is in use there. */
export const useColour = (slot: keyof Wearing) => useShop((s) => good(s.using[slot]).colour ?? '#888888');
