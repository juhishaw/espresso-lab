import { beforeEach, describe, expect, it, vi } from 'vitest';
import { good, GOOD_IDS, inSlot, SLOTS, STARTER } from '../model/shop';
import { useGuest } from './useGuest';
import { useShop } from './useShop';

// Node has no localStorage, and without one the save layer is never attached.
vi.hoisted(() => {
  const kept = new Map<string, string>();
  const localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
  vi.stubGlobal('localStorage', localStorage);
  vi.stubGlobal('window', { localStorage });
});

describe('the tip shop', () => {
  beforeEach(() => {
    useShop.setState({ owned: [], using: STARTER });
    useGuest.setState({ tips: 100 });
  });
  it('has exactly one free thing per slot, and it is what you start with', () => {
    for (const slot of SLOTS) expect(inSlot(slot).filter((id) => good(id).price === 0)).toEqual([STARTER[slot]]);
  });
  it('takes the price from the tips once, and never again', () => {
    expect(useShop.getState().take('olive')).toBe(true);
    expect(useGuest.getState().tips).toBe(40);
    expect(useShop.getState().using.overalls).toBe('olive');
    useShop.getState().take('cocoa');
    useShop.getState().take('olive');
    expect(useGuest.getState().tips).toBe(40);
  });
  it('sells nothing you cannot pay for', () => {
    expect(useShop.getState().take('sunset')).toBe(false);
    expect(useGuest.getState().tips).toBe(100);
    expect(useShop.getState().using.walls).toBe(STARTER.walls);
  });
  it('ignores saved data that is old or made up', () => {
    const merge = useShop.persist.getOptions().merge!;
    const s = merge({ owned: ['olive', 'gold-throne'], using: { overalls: 'indigo', cap: 'olive', walls: 'sage', hair: 7 } }, useShop.getState()) as ReturnType<typeof useShop.getState>;
    expect(s.owned).toEqual(['olive']);
    expect(s.using).toEqual(STARTER);
  });
  it('names everything in both languages', () => {
    for (const id of GOOD_IDS) expect(good(id).name.en && good(id).name.hi, id).toBeTruthy();
  });
});
