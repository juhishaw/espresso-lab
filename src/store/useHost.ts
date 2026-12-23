/** The welcome: who you are, and whether you want to watch or do. */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { BRAND } from '../brand';

export const NAME_LENGTH = 24;
export const cleanName = (raw: unknown) => (typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim().slice(0, NAME_LENGTH).trim() : '');

interface HostState {
  /** Saying hello, choosing what to do, or through the door. */
  stage: 'name' | 'choose' | 'in';
  /** Kept in this browser only. Empty if you would rather not say. */
  name: string;
  /** Recognised from an earlier visit. */
  back: boolean;
  /** Sitting back while the barista makes one coffee after another. */
  chill: boolean;
  meet: (name: string) => void;
}
export const useHost = create<HostState>()(
  persist(
    (set) => ({
      stage: 'name',
      name: '',
      back: false,
      chill: false,
      meet: (name) => set({ name: cleanName(name), back: false, stage: 'choose' }),
    }),
    {
      name: `${BRAND.storageKey}-you`,
      partialize: ({ name }) => ({ name }),
      merge: (saved, current) => {
        const name = cleanName((saved as { name?: unknown } | undefined)?.name);
        return name ? { ...current, name, back: true, stage: 'choose' } : current;
      },
    },
  ),
);
