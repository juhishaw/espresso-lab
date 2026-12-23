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
  /** Extra height: hops, dances, dangling. */
  hop?: number;
  ladder?: boolean;
  /** Follow closely rather than springily: he is standing on something that moves. */
  riding?: boolean;
  dangling?: boolean;
  thumb?: boolean;
  fan?: boolean;
  /** Raising his cap, 0 to 1. */
  cap?: number;
  toss?: boolean;
  look?: Vec;
}

/** The handle of the big crank on the side of the grinder. */
export const CRANK = { centre: [7.25, 3.15, 0.1] as Vec, radius: 0.72 };
export const crankAngle = () => (stage.action === 'grind' ? smoothstep(0.5, 0.9, stage.time) * (stage.time - 0.5) * 9 : 0.6);
/** Where the barrel of beans is: it rolls in along the front, then waits by the grinder. */
export const BARREL = { stop: 10, z: 2.9, radius: 0.95 };
export const barrelX = () => (stage.action === 'beans' ? 19 - (19 - BARREL.stop) * smoothstep(0, 1.15, stage.time) : BARREL.stop);

/** The espresso lever. 0 is up, 1 is pulled all the way down. */
export const leverEnd = (k: number): Vec => [-0.55, 5.9 - 1.5 * k, 1.15];

const REST = { right: [-0.62, 0.72, 0.16] as Vec, left: [0.62, 0.72, 0.16] as Vec };
const idle = (x: number, z: number, more: Partial<Act> = {}): Act => ({ feet: [x, 0, z], yaw: 0, ...REST, own: true, mood: 'calm', toss: true, ...more });
const sway = (t: number, speed: number) => Math.sin(t * speed);

/** Anything carried or poured: he goes to the handle, up a ladder if it is high, and holds on with both hands. */
function hold(calm: boolean): Act {
  const [x, y, z] = hands.right;
  const { palms, item } = poseFor(stage.action, 1, stage.target);
  const carrying = stage.action === 'carry';
  const up = carrying ? 0 : Math.max(0, y - 1.75);
  const wide = palms?.[1] === 'in' && Math.abs(hands.left[0] - x) < 2.6 && !(item && ['paddle', 'disc', 'whisk'].includes(item));
  return {
    feet: [x - (wide ? -0.1 : 0.8), up < 0.3 ? 0 : up, z - (wide ? 1.3 : 0.15)],
    yaw: wide ? 0 : 0.7,
    right: [x + 0.12, y + 0.12, z + 0.12],
    left: wide ? hands.left : [x + 0.18, y - 0.22, z + 0.2],
    mood: 'calm', ladder: up >= 0.3,
    hop: carrying && !calm ? Math.abs(sway(stage.time, 11)) * 0.18 : 0,
    look: [x + 1.5, y, z],
  };
}

export function act(clock: number, calm: boolean): Act {
  const { action, time, corner } = stage;
  const host = useHost.getState().stage;
  const order = useOrder.getState();
  const { recipe, phase, result } = useLab.getState();
  const t = calm ? 0 : clock;

  if (host === 'name') return idle(2.5, 3, { mood: 'happy', right: [-0.95 + sway(t, 9) * 0.16, 2.35, 0.3], toss: false });
  if (host === 'choose') return idle(2.5, 3, { mood: 'happy', right: [-1.05, 1.5, 0.5], left: [1.05, 1.5, 0.5], toss: false });

  const relaxed = useRelax.getState().on;
  if (useShop.getState().open && action === 'idle' && order.station === 'drink') return idle(2.4, 3, { mood: 'happy', right: [-1.05, 1.35, 0.35], left: [1.05, 1.35, 0.35], roll: sway(t, 1.6) * 0.05, yaw: sway(t, 0.8) * 0.35, toss: false });

  if (action === 'hand') {
    const brew = useBrew.getState();
    const step = stepNow(brew);
    // Past the cup, clear of the pot.
    const x = corner + 6.5;
    if (!step) return brew.step < 0 ? idle(x, 1.8, { mood: 'happy' }) : idle(x, 1.8, { mood: 'happy', right: [-0.8, 1.35, 0.5], thumb: true, toss: false });
    if (!brew.busy) return idle(x, 1.8, { look: [corner + 2.7, 1.5, 1] });
    if (step.act === 'heat' || step.act === 'wait') return idle(x, 1.8, { look: [corner + 2.7, 1.5, 1], yaw: -0.5, right: [-0.45, 1.05, 0.5], left: [0.45, 1.05, 0.5] });
    if (step.act === 'press') {
      const on = brewLive.time > 0.75 && brewLive.time < 4.1;
      return { feet: [hands.right[0], on ? hands.right[1] - 0.18 : hands.right[1] - 0.6, hands.right[2]], yaw: 0, right: [-0.95, 1.5, 0.1], left: [0.95, 1.5, 0.1], own: true, mood: 'happy', riding: on, roll: sway(t, 6) * 0.07 };
    }
    return hold(calm);
  }

  switch (action) {
    case 'beans': {
      const x = barrelX();
      if (time < 1.2) return { feet: [x + 1.35, 0, BARREL.z], yaw: -1.1, right: [x + 0.65, 1.35, BARREL.z + 0.4], left: [x + 0.65, 1.35, BARREL.z - 0.3], mood: 'happy', hop: calm ? 0 : Math.abs(sway(t, 13)) * 0.12 };
      return idle(BARREL.stop + 1.55, BARREL.z, { mood: 'happy', right: [-0.72, 1.4, 0.62], left: [0.7, 0.95, 0.2], thumb: true, toss: false, hop: calm ? 0 : Math.max(0, sway(time - 1.2, 9)) * 0.3 });
    }
    case 'grind': {
      const a = crankAngle();
      const [cx, cy, cz] = CRANK.centre;
      const at: Vec = [cx + Math.cos(a) * CRANK.radius, cy + Math.sin(a) * CRANK.radius, cz + 0.2];
      const cough = recipe.grind < BEANS[recipe.bean].start.grind - 45 && time > 1.5;
      return {
        feet: [cx - 1.15, 1.45, cz + 0.35], yaw: 0.65, ladder: true,
        right: cough ? [cx - 0.95, 3.35, cz + 1.1] : [at[0] - 0.1, at[1], at[2] + 0.05], left: at,
        mood: cough ? 'ouch' : 'calm', pitch: cough ? 0.22 + sway(t, 22) * 0.1 : 0.1 + sway(a, 1) * 0.08, look: at,
      };
    }
    case 'tamp': {
      // Climbs the tamper, jumps, and lands on it.
      const [x, y, z] = hands.right;
      const uneven = channelling(recipe) > 0.3;
      const on = time > 0.45 && time < 2.1;
      const leap = calm ? 0 : Math.sin(Math.PI * smoothstep(0.35, 0.95, time)) * 1.3 + (time > 1.2 ? Math.abs(Math.sin((time - 1.2) * 7)) * 0.25 * (time < 2 ? 1 : 0) : 0);
      return {
        feet: [x, on ? y - 0.22 : Math.max(0, y - 1.5), z], yaw: 0.1, riding: on, hop: leap,
        right: [-0.95, uneven ? 1.9 : 1.55 + leap * 0.3, 0.1], left: [0.95, uneven ? 1.2 : 1.55 + leap * 0.3, 0.1], own: true,
        mood: uneven ? 'worry' : 'happy', roll: uneven && on ? 0.16 + sway(t, 13) * 0.2 : 0,
      };
    }
    case 'steam': {
      const { temperature } = liveMilk.state;
      const [x, y, z] = hands.left;
      if (temperature > 67) return { feet: [x + 2.1, 0, z + 1], yaw: -0.5, right: [-0.95, 2.1, 0.3], left: [0.95, 2.1, 0.3], own: true, mood: 'ouch', hop: calm ? 0 : Math.abs(sway(t, 12)) * 0.4 };
      const stop = temperature >= 57;
      return { feet: [x + 0.95, 0, z + 0.35], yaw: stop ? 0 : -0.6, right: [x, y + 0.1, z + 0.12], left: stop ? [x + 2.5 + sway(t, 14) * 0.06, y + 1.05, z + 0.95] : [x + 0.05, y - 0.25, z + 0.2], mood: stop ? 'happy' : 'calm', look: stop ? undefined : [x - 1.2, 1.6, z] };
    }
    case 'pump': {
      const [x, y, z] = hands.right;
      return { feet: [x - 0.95, Math.max(0, y - 1.9), z + 0.15], yaw: 0.7, right: [x + 0.2, y - 0.55, z + 0.2], left: [x + 0.3, y - 0.6, z + 0.35], mood: 'happy', ladder: true, look: [x + 0.5, 2, z] };
    }
    case 'serve': {
      const z = hands.right[2];
      const x = corner + 2.7;
      return { feet: [x, 0, z - 1.35], yaw: 0, right: [x - 0.62, 1, z - 0.5], left: [x + 0.62, 1, z - 0.5], mood: 'happy', pitch: 0.12 };
    }
    case 'idle':
    case 'brew':
      break;
    default:
      return hold(calm);
  }

  // The shot runs on its own clock, so it goes by phase rather than by action.
  if (order.station === 'espresso' && phase !== 'idle') {
    const pct = shotLive.shot.extraction * 100;
    if (phase === 'done' && result) {
      if (relaxed) return idle(0.5, 2.7, { mood: 'happy', right: [-0.75, 1.4, 0.6], thumb: true, toss: false });
      if (result.godShot) return idle(0.5, 2.7, { mood: 'happy', right: [-0.9, 2.3 + sway(t, 9) * 0.25, 0.2], left: [0.9, 2.3 - sway(t, 9) * 0.25, 0.2], hop: Math.abs(sway(t, 4.5)) * 0.35, roll: sway(t, 4.5) * 0.12, toss: false });
      if (result.verdict === 'over') return idle(0.5, 2.7, { mood: 'ouch', fan: true, right: [-0.55 + sway(t, 14) * 0.25, 1.75, 0.75], toss: false });
      return idle(0.5, 2.7, result.verdict === 'under' ? { mood: 'worry', right: [-0.3, 1.5, 0.62], left: [0.3, 1.5, 0.62], toss: false } : { mood: 'happy', right: [-0.75, 1.4, 0.6], thumb: true, toss: false });
    }
    if (pct > TARGET.extraction.max) return idle(0, 2.7, { mood: 'ouch', yaw: -0.8, fan: true, right: [-0.5 + sway(t, 14) * 0.3, 1.8, 0.8], toss: false });
    if (pct >= TARGET.extraction.min) return idle(0, 2.7, { mood: 'happy', toss: false, right: [-0.9, 2 + sway(t, 9) * 0.4, 0.3], left: [0.9, 2 - sway(t, 9) * 0.4, 0.3], hop: Math.abs(sway(t, 9)) * 0.32, roll: sway(t, 4.5) * 0.18, yaw: sway(t, 2.2) * 0.5 });
    // Hanging off the lever, watching it drip.
    const end = leverEnd(1);
    const swing = sway(t, 2.1) * 0.14;
    return { feet: [end[0] + swing, end[1] - 3.2, end[2] + 0.05], yaw: -0.65, right: [end[0] - 0.2, end[1], end[2]], left: [end[0] + 0.2, end[1], end[2]], mood: channelling(recipe) > 0.3 ? 'worry' : 'calm', dangling: true, roll: swing * 0.8, look: [-3.2, 1.5, 0.5] };
  }

  if (isServed(order)) {
    const { reaction } = useGuest.getState();
    const x = corner + 4.7;
    if (!reaction) return idle(x, 2.9, { yaw: 0.35, mood: 'happy', toss: false });
    if (relaxed || reaction.hearts >= 4) {
      // A bow, cap in hand, then up again, over and over but never in a hurry.
      const bow = calm ? 0.6 : smoothstep(0.1, 0.4, (time % 4.5) / 4.5) * (1 - smoothstep(0.55, 0.8, (time % 4.5) / 4.5));
      return idle(x, 2.9, { yaw: 0.35, mood: 'happy', toss: false, pitch: bow * 0.6, cap: bow, right: [-0.45, 2.55 - bow * 0.2, 0.45 + bow * 0.45], left: [0.7, 0.9, -0.2] });
    }
    return idle(x, 2.9, { yaw: 0.35, mood: 'worry', toss: false, right: [-1.1, 1.45 + Math.max(0, sway(t, 2.4)) * 0.2, 0.4], left: [1.1, 1.45 + Math.max(0, sway(t, 2.4)) * 0.2, 0.4], roll: 0.08 });
  }

  switch (order.station) {
    case 'drink': return idle(4.9, 2.9, { yaw: 0.45, look: useGuest.getState().talk < 2 ? [2.3, 8, 7.4] : undefined, mood: 'happy', ...(useGuest.getState().talk === 1 && { right: [-0.95 + sway(t, 9) * 0.16, 2.35, 0.3] as Vec, toss: false }) });
    case 'beans': return idle(BARREL.stop + 1.55, BARREL.z);
    case 'espresso': return idle(1.2, 2.7);
    case 'milk': return order.milkResult && order.milkResult.score < 75 ? idle(1.9, 1.7, { mood: 'worry' }) : idle(frothMode() === 'cold' ? 3 : 1.9, 1.7, { mood: 'happy' });
    case 'flavour': return idle(corner - 0.75, 2.4);
    case 'build': return idle(corner + 0.7, 2.4, { yaw: 0.25 });
  }
}
/** Off to the brew bar and back is a cut, not a walk. */
export const FAR = CORNER.brew * 0.6;
