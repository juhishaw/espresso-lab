/** Who is at the counter, what they asked for, and what they thought of it. */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { BRAND } from '../brand';
import { DRINKS } from '../model/drinks';
import { makeOrder, PEOPLE, react, type Order, type Reaction, type Served } from '../model/customers';
import type { useOrder } from './useOrder';

interface GuestState {
  /** Counts up. The person is PEOPLE[visit % PEOPLE.length]. */
  visit: number;
  order: Order;
  reaction: Reaction | null;
  /** In rupees, kept between visits to the page. */
  tips: number;
  /** The hello: 0 the guest greets, 1 the barista answers, 2 down to the order. */
  talk: 0 | 1 | 2;
  /** Change what they came in for. */
  ask: (order: Order) => void;
  taste: (cup: Served) => void;
  /** Pay from the tip jar. False if there is not enough in it. */
  spend: (rupees: number) => boolean;
  next: () => void;
}

export const useGuest = create<GuestState>()(
  persist(
    (set, get) => ({
      visit: 0,
      order: makeOrder(Math.random),
      reaction: null,
      tips: 0,
      talk: 0,
      ask: (order) => set({ order, reaction: null, talk: 2 }),
      taste: (cup) =>
        set((s) => {
          if (s.reaction) return s;
          const reaction = react(s.order, cup);
          return { reaction, tips: s.tips + reaction.tip };
        }),
      spend: (rupees) => {
        const { tips } = get();
        if (tips < rupees) return false;
        set({ tips: tips - rupees });
        return true;
      },
      next: () => set((s) => ({ visit: s.visit + 1, order: makeOrder(Math.random, s.order.drink), reaction: null, talk: 0 })),
    }),
    {
      name: `${BRAND.storageKey}-tips`,
      partialize: ({ tips }) => ({ tips }),
      merge: (saved, current) => {
        const tips = (saved as { tips?: unknown } | undefined)?.tips;
        return { ...current, tips: typeof tips === 'number' && Number.isFinite(tips) && tips >= 0 ? tips : 0 };
      },
    },
  ),
);
export const guestAt = (visit: number) => PEOPLE[visit % PEOPLE.length]!;

/** They order, wander off while you work, and come back when the drink is up. */
export const isServed = ({ station, drink, built }: Pick<ReturnType<typeof useOrder.getState>, 'station' | 'drink' | 'built'>) =>
  station === 'build' && built >= DRINKS[drink].build.length;
