import { create } from 'zustand';
import { BRAND } from '../brand';

/** The scroll intro is for first visits. Anyone who has been here before goes straight in. */
const KEY = `${BRAND.storageKey}-woken`;
const seen = () => {
  try {
    return ['', '-woken', '-you', '-tips'].some((end) => localStorage.getItem(BRAND.storageKey + end) !== null);
  } catch {
    // Storage is blocked, so there is no telling. Do not hold anyone up.
    return true;
  }
};
export const useWake = create<{ showing: boolean }>()(() => ({ showing: !seen() }));

export function finishWake(): void {
  try {
    localStorage.setItem(KEY, '1');
  } catch { /* It will play again next time. */ }
  window.scrollTo(0, 0);
  useWake.setState({ showing: false });
}
