/** Where things stand on the brew bar, and what the barista's hands do there. Positions are along the bar from its corner. */
import { DROP, LEAD, live, stepNow, useBrew } from '../store/useBrew';
import type { MethodId } from '../model/brew';
import type { Item, Pose, Vec } from './poses';

export const BENCH = { mill: [0.4, 0, 1.1] as Vec, pot: [2.7, 0, 1] as Vec, cup: [5, 0, 1.2] as Vec };

interface Pot {
  /** Height of the opening. */
  rim: number;
  /** Where the hand holds it and where it pours from, seen from the front: [right, up]. */
  grip: [number, number];
  spout: [number, number];
  tilt: number;
  /** Held round its body, not by a handle. */
  open?: boolean;
  /** Height it stands off the counter. */
  up: number;
}
export const POTS: Record<MethodId, Pot> = {
  filter: { rim: 2.5, open: true, grip: [-0.72, 0.75], spout: [0.62, 1.2], tilt: 1.2, up: 0 },
  moka: { rim: 1.15, grip: [-1.46, 1.75], spout: [0.95, 2.2], tilt: 0.95, up: 0.35 },
  press: { rim: 2.5, grip: [-1.67, 1.3], spout: [0.92, 2.42], tilt: 0.95, up: 0 },
  v60: { rim: 2.85, open: true, grip: [-0.78, 0.7], spout: [0.86, 1.32], tilt: 1.25, up: 0 },
  aeropress: { rim: 3.05, open: true, grip: [-0.78, 0.7], spout: [0.86, 1.32], tilt: 1.25, up: 0 },
  coldbrew: { rim: 2.75, open: true, grip: [-0.8, 1.3], spout: [0.95, 2.72], tilt: 1.05, up: 0 },
  chemex: { rim: 3.15, open: true, grip: [-0.6, 1.75], spout: [0.98, 3.1], tilt: 1.25, up: 0 },
};
export const CUP_RIM = (id: MethodId) => (id === 'filter' ? 0.75 : id === 'coldbrew' ? 1.6 : 1.2);

/** The lip of each hand-held tool, from the hand, before tilting. */
export const LIPS = { kettle: [2.99, 0.32], jug: [1.55, 0.6], jar: [1, 0.2], tumbler: [0.85, 0.75] } as const;
const TILT = { kettle: 0.55, jug: 1, jar: 1.35, tumbler: 1.65 } as const;
export const turn = ([x, y]: readonly [number, number], tilt: number): [number, number] => [x * Math.cos(tilt) + y * Math.sin(tilt), y * Math.cos(tilt) - x * Math.sin(tilt)];

const REST = { right: [1.35, 0.75, -0.55] as Vec, left: [4.35, 0.75, -0.55] as Vec, x: 2.85 };

/** Lift something over an opening, tip it, and (for a step with an end) put it back. */
function pourOver(item: keyof typeof LIPS, over: Vec, seconds?: number, clearance = 0.45): Pose {
  const tilt = TILT[item];
  const [dx, dy] = turn(LIPS[item], tilt);
  const at: Vec = [over[0] - dx, over[1] + clearance - dy, over[2]];
  const left: Vec = [over[0] + 1.6, 0.8, 0.4];
  const x = over[0] + 0.15;
  const up = { right: [at[0] - 0.3, at[1], at[2]] as Vec, left, x, tilt: 0 };
  const end = seconds ? [{ t: seconds - 1.05, right: at, left, x, tilt: tilt * 1.12 }, { ...up, t: seconds - 0.6 }, { t: seconds, ...REST }] : [];
  return { item, look: over, frames: [{ t: 0, ...REST }, { ...up, t: 0.65 }, { t: LEAD, right: at, left, x, tilt }, ...end] };
}

export function handPose(): Pose {
  const s = useBrew.getState();
  const step = stepNow(s);
  const idle: Pose = { look: [2.7, 1.6, 1], frames: [{ t: 0, ...REST }] };
  // Looks at you while you choose, and when the cup is ready.
  if (!step) return { ...idle, look: [2.7, 7, 14] };
  if (!s.busy) return idle;
  const [px, , pz] = BENCH.pot;
  const pot = POTS[s.method];
  const rim = pot.rim + pot.up;
  const over: Vec = [px, rim, pz];
  switch (step.act) {
    case 'grind': {
      const [x, , z] = BENCH.mill;
      const hold = { right: [x, 3.25, z] as Vec, left: [x + 0.62, 1.5, z] as Vec, x: 2.1 };
      return { look: [x, 2, z], palms: ['down', 'in'], grip: [true, false], busy: [0, 0.85, 5], frames: [{ t: 0, ...REST }, { t: 0.7, ...hold }] };
    }
    case 'add':
      return pourOver('jar', over, step.seconds);
    case 'pour': {
      const pose = pourOver('kettle', over, step.seconds);
      return s.method === 'chemex' || s.method === 'v60' ? { ...pose, busy: [0, 0.26, 2.4] } : pose;
    }
    case 'milk':
      return pourOver('jug', [BENCH.cup[0], CUP_RIM(s.method), BENCH.cup[2]], step.seconds);
    case 'pull': {
      const [x, , z] = BENCH.cup;
      const [dx] = turn(LIPS.tumbler, TILT.tumbler);
      const hold = { right: [x - dx, 3.7, z] as Vec, left: [x + 1.05, 1.1, z] as Vec, x: x - 0.1 };
      return { item: 'tumbler' as Item, palms: ['in', 'in'], look: [x, 1.6, z], busy: [0.95, 0, 4.7], frames: [{ t: 0, ...REST }, { t: 0.7, ...hold }, { t: LEAD, ...hold, tilt: TILT.tumbler }] };
    }
    case 'spice': {
      // A pinch from above, then let go.
      const at = (t: number, y: number) => ({ t, right: [px - 0.3, y, pz - 0.35] as Vec, left: [px + 0.95, 1.2, pz] as Vec, x: 2.9 });
      return { palms: ['down', 'in'], grip: [live.time < DROP, false], look: over, frames: [{ t: 0, ...REST }, at(0.65, rim + 1.45), at(1.25, rim + 1.45), { t: 1.9, ...REST }] };
    }
    case 'disc': {
      const at = (t: number, y: number) => ({ t, right: [px - 0.25, y, pz - 0.1] as Vec, left: [px + 0.95, 1.2, pz] as Vec, x: 2.9 });
      return { item: 'disc', palms: ['in', 'in'], grip: [true, false], look: over, frames: [{ t: 0, ...REST }, at(0.7, rim + 1.9), at(1.4, rim + 0.85), at(2, rim + 0.8), at(2.3, rim + 1.7), { t: 2.8, ...REST }] };
    }
    case 'stir': {
      const at = (t: number, y: number) => ({ t, right: [px - 0.25, y, pz - 0.1] as Vec, left: [px + 0.95, 1.2, pz] as Vec, x: 2.9 });
      return { item: 'paddle', grip: [true, false], look: over, busy: [0.05, 0.32, 7], frames: [{ t: 0, ...REST }, at(0.6, rim + 1.6), at(1, rim + 0.85), at(2.3, rim + 0.85), at(2.6, rim + 1.6), { t: 3, ...REST }] };
    }
    case 'press': {
      const plunge = PLUNGE[s.method === 'aeropress' ? 'aeropress' : 'press'];
      const at = (t: number, y: number) => ({ t, right: [px, y, pz] as Vec, left: [px + 1.15, 1.3, pz] as Vec, x: 2.9 });
      return { palms: ['down', 'in'], look: over, frames: [{ t: 0, ...REST }, at(0.8, plunge.up + plunge.rod + 0.35), at(4, plunge.down + plunge.rod + 0.35), { t: 4.6, ...REST }] };
    }
    case 'assemble': {
      // The top half waits past the cup, out of the way.
      const top = (t: number, x: number, y: number, stand: number) => ({ t, right: [x - 0.85, y, pz] as Vec, left: [x + 0.85, y, pz] as Vec, x: stand });
      return { palms: ['in', 'in'], look: over, frames: [{ t: 0, ...REST }, top(0.75, 6.6, 0.8, 5.4), top(1.2, 5.4, 2.6, 4.6), top(1.8, px, 2.2, 2.9), top(2.4, px, 2.15, 2.9), { t: 3, ...REST }] };
    }
    case 'serve': {
      const cup: Vec = [BENCH.cup[0], CUP_RIM(s.method), BENCH.cup[2]];
      const [dx, dy] = turn([pot.spout[0] - pot.grip[0], pot.spout[1] - pot.grip[1]], pot.tilt);
      const left: Vec = [6.3, 0.8, 0.4];
      const hold = { right: [px + pot.grip[0], pot.up + pot.grip[1], pz] as Vec, left, x: 2.9, tilt: 0 };
      const tip = { right: [cup[0] - dx, cup[1] + 0.4 - dy, cup[2]] as Vec, left, x: 4.2 };
      return { palms: ['in', 'down'], grip: [!pot.open, false], look: cup, frames: [{ t: 0, ...REST }, { ...hold, t: 0.5 }, { ...tip, t: 1.25, tilt: pot.tilt }, { ...tip, t: 3.3, tilt: pot.tilt * 1.15 }, { ...hold, t: 3.9 }, { t: 4.4, ...REST }] };
    }
    default:
      return { ...idle, look: [px, 1.4, pz] };
  }
}

/** Height of the filter before and after pressing, and of the rod above it. */
export const PLUNGE = { press: { up: 2.25, down: 0.62, rod: 2.15 }, aeropress: { up: 2.75, down: 1.72, rod: 1.55 } };
