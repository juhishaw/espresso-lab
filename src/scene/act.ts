/**
 * What the little barista does, worked out fresh every frame from the same state the rest of the
 * game runs on. It returns where his feet, hands and feelings should be; MiniBarista.tsx springs
 * him there. Nothing in here changes the game.
 */
import { BEANS } from '../model/beans';
import { channelling } from '../model/extraction';
import { TARGET } from '../model/scoring';
import { CORNER, stage } from '../store/director';
import { frothMode, liveMilk } from '../store/milkRunner';
import { live as shotLive } from '../store/shotRunner';
import { live as brewLive, stepNow, useBrew } from '../store/useBrew';
import { isServed, useGuest } from '../store/useGuest';
import { useHost } from '../store/useHost';
import { useLab } from '../store/useLab';
import { useRelax } from '../store/useRelax';
import { useShop } from '../store/useShop';
import { useOrder } from '../store/useOrder';
import { smoothstep } from './layout';
import { PLUNGE } from './brewPoses';
import { hands, poseFor, type Vec } from './poses';

export type Mood = 'calm' | 'happy' | 'worry' | 'ouch';
export interface Act {
  feet: Vec;
  /** Which way he faces: 0 is out at you, positive is towards the right of the bar. */
  yaw: number;
  /** World positions, or a place beside his own body: [out, up, forward]. */
  right: Vec;
  left: Vec;
  /** The hands above are relative to him rather than to the room. */
  own?: boolean;
  mood: Mood;
  /** Lean to the side, and forwards. */
  roll?: number;
  pitch?: number;
  /** Knees bent, feet braced: how far the hips drop. */
  crouch?: number;
  /** Small movements of the head: yes, and no. */
  nod?: number;
  shake?: number;
  /** Keep facing `yaw` while moving, to push something along. */
  facing?: boolean;
  /** Standing on crates. */
  ladder?: boolean;
  thumb?: boolean;
  fan?: boolean;
  /** Raising his cap, 0 to 1. */
  cap?: number;
  look?: Vec;
}

/** The handle of the big crank on the side of the grinder. */
export const CRANK = { centre: [7.25, 3.15, 0.1] as Vec, radius: 0.5 };
export const crankAngle = () => (stage.action === 'grind' ? smoothstep(0.5, 0.9, stage.time) * (stage.time - 0.5) * 9 : 0.6);
/** The one enormous bean he rolls up to the grinder, where it breaks into small ones. */
export const BEAN = { start: 5.4, stop: 8.3, z: 2.7, radius: 1.15 };
/** Where he waits once the bean is delivered. */
const BY_GRINDER = 5.9;
export const beanX = () => BEAN.start + (BEAN.stop - BEAN.start) * smoothstep(0.15, 1.35, stage.time);

/** The espresso lever. 0 is up, 1 is pulled all the way down. */
export const leverEnd = (k: number): Vec => [-0.55, 5.5 - 2.1 * k, 1.05 + 0.25 * k];

const REST = { right: [-0.52, 1.06, 0.12] as Vec, left: [0.52, 1.06, 0.12] as Vec };
const idle = (x: number, z: number, more: Partial<Act> = {}): Act => ({ feet: [x, 0, z], yaw: 0, ...REST, own: true, mood: 'calm', ...more });
const THUMB: Partial<Act> = { mood: 'happy', right: [-0.5, 1.82, 0.72], thumb: true };
const WAVE = (t: number): Vec => [-0.78 + sway(t, 7) * 0.12, 2.72, 0.3];
const sway = (t: number, speed: number) => Math.sin(t * speed);

/** Anything carried or poured: he goes to the handle, up a ladder if it is high, and holds on with both hands. */
function hold(): Act {
  const [x, y, z] = hands.right;
  const { palms, item } = poseFor(stage.action, 1, stage.target);
  const carrying = stage.action === 'carry';
  const up = carrying ? 0 : Math.max(0, y - 2.25);
  const wide = palms?.[1] === 'in' && Math.abs(hands.left[0] - x) < 2.6 && !(item && ['paddle', 'disc', 'whisk'].includes(item));
  return {
    feet: [x - (wide ? -0.1 : 0.8), up < 0.3 ? 0 : up, z - (wide ? 0.95 : 0.1)],
    yaw: wide ? 0 : 0.7,
    right: [x + 0.12, y + 0.12, z + 0.12],
    left: wide ? hands.left : [x + 0.18, y - 0.22, z + 0.2],
    mood: 'calm', ladder: up >= 0.3,
    look: [x + 1.5, y, z],
  };
}

/** Both arms up for a moment, then he just stands there beaming. */
function cheer(t: number, since: number): Act {
  const up = 1 - smoothstep(2, 2.8, since);
  return idle(0.5, 2.7, { mood: 'happy', right: [-0.62 - up * 0.1, 1.5 + up * 1.35 + sway(t, 6) * 0.07 * up, 0.4], left: [0.62 + up * 0.1, 1.5 + up * 1.35 - sway(t, 6) * 0.07 * up, 0.4] });
}

/** `film` leaves out the welcome, so the opening can use the same moves. */
export function act(clock: number, calm: boolean, film = false): Act {
  const { action, time, corner } = stage;
  const host = film ? 'in' : useHost.getState().stage;
  const order = useOrder.getState();
  const { recipe, phase, result } = useLab.getState();
  const t = calm ? 0 : clock;

  if (host === 'name') return idle(2.5, 3, { mood: 'happy', right: WAVE(t) });
  if (host === 'choose') return idle(2.5, 3, { mood: 'happy', right: [-0.85, 1.5, 0.5], left: [0.85, 1.5, 0.5] });

  const relaxed = useRelax.getState().on;
  if (useShop.getState().open && action === 'idle' && order.station === 'drink') return idle(2.4, 3, { mood: 'happy', right: [-0.8, 1.35, 0.35], left: [0.8, 1.35, 0.35], yaw: sway(t, 0.8) * 0.45 });

  if (action === 'hand') {
    const brew = useBrew.getState();
    const step = stepNow(brew);
    // Past the cup, clear of the pot.
    const x = corner + 6.5;
    if (!step) return brew.step < 0 ? idle(x, 1.8, { mood: 'happy' }) : idle(x, 1.8, THUMB);
    if (!brew.busy) return idle(x, 1.8, { look: [corner + 2.7, 1.5, 1] });
    if (step.act === 'heat' || step.act === 'wait') return idle(x, 1.8, { look: [corner + 2.7, 1.5, 1], yaw: -0.5, right: [-0.3, 1.42, 0.5], left: [0.3, 1.42, 0.5] });
    if (step.act === 'press') {
      // Both palms on the knob, leaning in as it goes down.
      const [px, py, pz] = hands.right;
      const { up, down: low, rod } = PLUNGE[brew.method === 'aeropress' ? 'aeropress' : 'press'];
      const down = smoothstep(0.75, 4.1, brewLive.time);
      return { feet: [px, (up + low) / 2 + rod - 1.7, pz - 1.1], yaw: 0, right: [px - 0.1, py - 0.25, pz], left: [px + 0.1, py - 0.25, pz], mood: 'happy', ladder: true, pitch: 0.12 + down * 0.3, crouch: down * 0.12, look: [px, py, pz] };
    }
    return hold();
  }

  switch (action) {
    case 'beans': {
      // Rolls the bean up to the grinder, both hands on it, then steps back to admire it.
      const x = beanX();
      if (time < 1.4) {
        const pat = sway(time, 8) * 0.2;
        return { feet: [x - 1.45, 0, BEAN.z], yaw: Math.PI / 2, facing: true, right: [x - 0.78, 1.15 - pat, BEAN.z + 0.24], left: [x - 0.78, 1.15 + pat, BEAN.z - 0.24], mood: 'calm', pitch: 0.42, crouch: 0.16, look: [x + 1, 1.2, BEAN.z] };
      }
      return idle(BY_GRINDER, BEAN.z, { ...THUMB, look: time < 2.3 ? [7.8, 5, 0] : undefined });
    }
    case 'grind': {
      const a = crankAngle();
      const [cx, cy, cz] = CRANK.centre;
      const at: Vec = [cx + Math.cos(a) * CRANK.radius, cy + Math.sin(a) * CRANK.radius, cz + 0.2];
      const cough = recipe.grind < BEANS[recipe.bean].start.grind - 45 && time > 1.5;
      return {
        feet: [cx - 0.95, 1.25, cz + 0.55], yaw: 1.1, ladder: true,
        right: cough ? [cx - 0.75, 3.55, cz + 1] : [at[0] - 0.06, at[1], at[2] + 0.2], left: at,
        mood: cough ? 'ouch' : 'calm', pitch: cough ? 0.25 + sway(t, 14) * 0.05 : 0.14 + sway(a, 1) * 0.07, look: at,
      };
    }
    case 'tamp': {
      // Behind the mat, both hands on the tamper, leaning his weight straight down.
      const [x, y, z] = hands.right;
      const uneven = channelling(recipe) > 0.3;
      const on = smoothstep(0.35, 0.7, time) * (1 - smoothstep(2, 2.3, time));
      const press = on * (calm ? 1 : 0.75 + 0.25 * sway(time, 5));
      const top = y - 0.24;
      return {
        feet: [x, 0.45, z - 0.8], yaw: 0, ladder: true, right: [x - 0.07, top, z - 0.02], left: [x + 0.07, top + 0.05, z + 0.02],
        mood: uneven ? 'worry' : 'calm', pitch: 0.12 + press * 0.3, crouch: press * 0.1, roll: uneven ? 0.14 * on : 0, nod: 0.12,
      };
    }
    case 'steam': {
      const { temperature } = liveMilk.state;
      const [x, y, z] = hands.left;
      if (temperature > 67) return { feet: [x + 2.1, 0, z + 1], yaw: -0.5, right: [-0.75, 2.3, 0.35], left: [0.75, 2.3, 0.35], own: true, mood: 'ouch', pitch: -0.14 };
      const stop = temperature >= 57;
      return { feet: [x + 1, 0, z + 0.45], yaw: stop ? -0.1 : -0.75, right: [x + 0.1, y + 0.1, z + 0.12], left: stop ? [x + 2.15, y + 1.1, z + 1.1] : [x + 0.2, y - 0.2, z + 0.3], mood: stop ? 'happy' : 'calm', look: stop ? undefined : [x - 0.6, 1.4, z] };
    }
    case 'pump': {
      const [x, y, z] = hands.right;
      return { feet: [x - 0.7, Math.max(0, y - 2.35), z + 0.35], yaw: 0.9, right: [x + 0.2, y - 0.5, z + 0.2], left: [x + 0.24, y - 0.56, z + 0.36], mood: 'happy', ladder: true, look: [x + 0.5, 2, z] };
    }
    case 'serve': {
      const z = hands.right[2];
      const x = corner + 2.7;
      return { feet: [x, 0, z - 1.35], yaw: 0, facing: true, right: [x - 0.5, 1.25, z - 0.75], left: [x + 0.5, 1.25, z - 0.75], mood: 'happy', pitch: 0.22, crouch: 0.08 };
    }
    case 'idle':
    case 'brew':
      break;
    default:
      return hold();
  }

  // The shot runs on its own clock, so it goes by phase rather than by action.
  if (order.station === 'espresso' && phase !== 'idle') {
    const pct = shotLive.shot.extraction * 100;
    if (phase === 'done' && result) {
      if (relaxed) return idle(0.5, 2.7, THUMB);
      if (result.godShot) return cheer(t, time);
      if (result.verdict === 'over') return idle(0.5, 2.7, { mood: 'ouch', fan: true, right: [-0.4 + sway(t, 9) * 0.14, 2, 0.62] });
      return idle(0.5, 2.7, result.verdict === 'under' ? { mood: 'worry', right: [-0.12, 1.55, 0.5], left: [0.14, 1.55, 0.5] } : THUMB);
    }
    if (pct > TARGET.extraction.max) return idle(0, 2.7, { mood: 'ouch', yaw: -0.8, fan: true, right: [-0.4 + sway(t, 9) * 0.14, 2, 0.62] });
    if (pct >= TARGET.extraction.min) return idle(0, 2.7, { mood: 'happy', yaw: -0.4, look: [-3.2, 1.5, 0.5], right: [-0.72, 1.75, 0.6], left: [0.4, 1.3, 0.35], nod: sway(t, 2.6) * 0.04 });
    // Leaning on the lever, watching it drip.
    const end = leverEnd(1);
    const swing = sway(t, 2.1) * 0.14;
    return { feet: [end[0] + 0.72, end[1] - 1.95, end[2] - 0.05], yaw: -0.95, right: [end[0] + 0.02, end[1], end[2] + 0.12], left: [end[0] + 0.2, end[1], end[2] - 0.1], mood: channelling(recipe) > 0.3 ? 'worry' : 'calm', ladder: true, pitch: 0.14 + swing * 0.3, look: [-3.2, 1.5, 0.5] };
  }

  if (isServed(order)) {
    const { reaction } = useGuest.getState();
    const x = corner + 4.7;
    if (!reaction) return idle(x, 2.9, { yaw: -0.55, mood: 'happy', look: [corner + 1, 2.4, 3.2] });
    if (relaxed || reaction.hearts >= 4) {
      // A bow, cap in hand, then up again, over and over but never in a hurry.
      const bow = calm ? 0.6 : smoothstep(0.1, 0.4, (time % 4.5) / 4.5) * (1 - smoothstep(0.55, 0.8, (time % 4.5) / 4.5));
      return idle(x, 2.9, { yaw: -0.55, mood: 'happy', look: [corner + 1, 2.4, 3.2], pitch: bow * 0.42, cap: bow, right: [-0.4 + bow * 0.08, 1.9 + bow * 0.95, 0.35], left: [0.5, 1.05, -0.08] });
    }
    return idle(x, 2.9, { yaw: -0.4, mood: 'worry', look: [corner + 1, 2.4, 3.2], right: [-0.8, 1.5, 0.4], left: [0.8, 1.5, 0.4], roll: 0.04 });
  }

  switch (order.station) {
    case 'drink': return idle(4.7, 2.9, { yaw: -0.55, mood: 'happy', ...(useGuest.getState().talk === 1 && { right: WAVE(t) }) });
    case 'beans': return idle(BY_GRINDER, BEAN.z);
    case 'espresso': return idle(1.2, 2.7);
    case 'milk': return order.milkResult && order.milkResult.score < 75 ? idle(1.9, 1.7, { mood: 'worry' }) : idle(frothMode() === 'cold' ? 3 : 1.9, 1.7, { mood: 'happy' });
    case 'flavour': return idle(corner - 0.75, 2.4);
    case 'build': return idle(corner + 0.7, 2.4, { yaw: 0.25 });
  }
}
/** Off to the brew bar and back is a cut, not a walk. */
export const FAR = CORNER.brew * 0.6;
