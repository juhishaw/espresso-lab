/**
 * The director: turns a button press into something the barista does.
 *
 * `perform('tamp', next)` plays one action and then calls `next`. The 3D barista reads
 * `stage` every frame to find their pose. The clock lives here rather than in the scene,
 * so the workflow runs the same when 3D is not available.
 */
import { create } from 'zustand';
import { pace } from './useRelax';

/** Seconds each action takes. Infinity means "until told otherwise". */
export const ACTIONS = {
  idle: Infinity,
  place: 1.8,
  carry: 2.6,
  beans: 2.8,
  grind: 3,
  tamp: 2.6,
  lock: 1.6,
  brew: Infinity,
  steam: Infinity,
  whisk: Infinity,
  pump: 1.3,
  ice: 2.2,
  water: 2.6,
  tonic: 2.6,
  milk: 2.8,
  espresso: 2.6,
  foam: 2.4,
  art: 7,
  shake: 3.2,
  serve: 2.6,
  /** Anything at the brew bar. useBrew keeps the time. */
  hand: Infinity,
} as const;
export type Action = keyof typeof ACTIONS;

/** Raw state for the scene. `target` says which bottle is being pumped. */
export const stage: { action: Action; time: number; target: number; corner: number; from: number } = { action: 'idle', time: 0, target: 0, corner: 0, from: 0 };

/** How far along the counter each work area is from the main one. */
export const CORNER = { main: 0, flavour: 11.55, art: 23, brew: 34 } as const;

/** Pick up the drink and walk it to another part of the bar. */
export function walkTo(corner: number, target = 0): void {
  if (corner === stage.corner) return;
  stage.from = stage.corner;
  stage.corner = corner;
  perform('carry', undefined, target);
}

/** The same action name for React, which changes a few times a minute, not every frame. */
export const useAction = create<{ action: Action }>()(() => ({ action: 'idle' }));

let frame = 0;

export function perform(action: Action, onDone?: () => void, target = 0): void {
  cancelAnimationFrame(frame);
  Object.assign(stage, { action, time: 0, target });
  useAction.setState({ action });

  let last = performance.now();
  const tick = (now: number) => {
    stage.time += Math.min((now - last) / 1000, 0.1) * pace();
    last = now;
    if (stage.time < ACTIONS[action]) {
      frame = requestAnimationFrame(tick);
      return;
    }
    // Go idle first, so `onDone` can start the next action.
    perform('idle');
    onDone?.();
  };
  frame = requestAnimationFrame(tick);
}
