/** Relax mode: no scores, a slower pace, and soft sounds from the café. The game underneath is the same. */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ambience } from '../audio/ambience';
import { enableSound } from '../audio/hiss';
import { BRAND } from '../brand';
import { useLab } from './useLab';

export const SOUNDS = ['rain', 'cafe', 'music'] as const;
export type SoundId = (typeof SOUNDS)[number];

interface RelaxState {
  on: boolean;
  sounds: Record<SoundId, boolean>;
}
export const useRelax = create<RelaxState>()(
  persist(() => ({ on: false, sounds: { rain: true, cafe: false, music: true } }) as RelaxState, {
    name: `${BRAND.storageKey}-relax`,
    merge: (saved, current) => {
      const s = (saved ?? {}) as { on?: unknown; sounds?: Partial<Record<SoundId, unknown>> };
      const sounds = { ...current.sounds };
      for (const id of SOUNDS) if (typeof s.sounds?.[id] === 'boolean') sounds[id] = s.sounds[id] as boolean;
      return { on: s.on === true, sounds };
    },
  }),
);

/** How fast hands and cameras move. */
export const pace = () => (useRelax.getState().on ? 0.72 : 1);

const hear = (on: boolean) => {
  enableSound(on);
  useLab.getState().setSound(on);
};
/** Call from a click: browsers only allow sound after one. */
export function setRelax(on: boolean): void {
  useRelax.setState({ on });
  if (on) hear(true);
}
export function toggleSound(id: SoundId): void {
  const { sounds } = useRelax.getState();
  // If everything is muted, a tap on a sound means you want to hear it.
  const wake = !useLab.getState().sound;
  useRelax.setState({ sounds: { ...sounds, [id]: wake || !sounds[id] } });
  if (wake) hear(true);
}

const mix = () => {
  const { on, sounds } = useRelax.getState();
  const heard = on && useLab.getState().sound;
  ambience({ rain: heard && sounds.rain, cafe: heard && sounds.cafe, music: heard && sounds.music });
};
useRelax.subscribe(mix);
useLab.subscribe((s, before) => s.sound !== before.sound && mix());
