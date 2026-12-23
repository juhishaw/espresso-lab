/**
 * What the barista's hands do for each action, as keyframes in world space. The 3D figure
 * works out shoulders and elbows from these, so a new action is only a few lines here.
 *
 * The barista faces us, so their right hand is on our left, next to the machine.
 */
import { artPour } from '../latte/cupArt';
import { handPose } from './brewPoses';
import { CORNER, stage, type Action } from '../store/director';

export type Vec = [number, number, number];
export type Item = 'portafilter' | 'jug' | 'whisk' | 'scoop' | 'kettle' | 'bottle' | 'shot' | 'spoon' | 'shaker' | 'vessel' | 'pitcher' | 'jar' | 'paddle' | 'disc' | 'tumbler';

interface Frame {
  t: number;
  right: Vec;
  left: Vec;
  /** Where the body stands along the counter. */
  x: number;
  /** Tilt of the item in the right hand, in radians. */
  tilt?: number;
}
export interface Pose {
  item?: Item;
  /** Seconds between which liquid leaves the item. */
  pour?: [number, number];
  look: Vec;
  /** Small repeating movement: [height, circle, speed]. */
  busy?: [number, number, number];
  /** Which way the palms face. Holding something defaults to 'in', resting to 'down'. */
  palms?: ['in' | 'down', 'in' | 'down'];
  /** Hands closed around something: [right, left]. */
  grip?: [boolean, boolean];
  frames: Frame[];
}

/** Things held flat against an open palm. Everything else has a handle to close the hand around. */
export const OPEN: ReadonlySet<Item | undefined> = new Set<Item>(['shot', 'jar', 'tumbler', 'shaker', 'vessel']);

/** Fixed places on the bar. */
export const SPOT = {
  bar: [-3.4, 0, 0] as Vec,
  barTurn: 0.3,
  drink: [2.7, 0, 1] as Vec,
  mat: [4.5, 0, 1.2] as Vec,
  grinder: [8.4, 0, -0.9] as Vec,
  /** Behind the glass, clear of the crates he climbs to tip the ice in. */
  ice: [1.4, 0, -0.9] as Vec,
  jug: [1.2, 0, 1] as Vec,
  wandTip: [-0.2, 1.42, -0.61] as Vec,
  /** Where the drink stands: under the right pump, or in front of the barista. */
  drinkAt: (corner: number, target: number): Vec => (corner === CORNER.flavour ? [12 + target * 0.95, 0, 2.05] : [2.7 + corner, 0, 1]),
  syrup: (i: number): Vec => [12 + (i % 6) * 0.95, 0, 0.9],
};

const REST = { right: [1.35, 0.75, -0.55] as Vec, left: [4.35, 0.75, -0.55] as Vec, x: 2.85 };
const LEFT_REST: Vec = [4.2, 0.75, -0.4];
const pourFrom = (height: number, tilt: number, end: number, dx = 0): Frame[] => [
  { t: 0, ...REST },
  { t: 0.7, right: [1.25 + dx, height + 0.9, 1.15], left: [3.75, 0.9, 0.8], x: 2.8, tilt: 0 },
  { t: 1, right: [1.45 + dx, height + 1.2, 1.15], left: [3.7, 0.9, 0.8], x: 2.8, tilt },
  { t: end - 0.7, right: [1.45 + dx, height + 1.1, 1.15], left: [3.7, 0.9, 0.8], x: 2.8, tilt: tilt * 1.15 },
  { t: end - 0.35, right: [1.3 + dx, height + 0.7, 1.1], left: [3.8, 0.9, 0.7], x: 2.85, tilt: 0 },
  { t: end, ...REST },
];

/** Poses written for the main area, moved along to wherever the barista is working. */
const shift = (pose: Pose, dx: number): Pose =>
  dx === 0 ? pose : { ...pose, look: [pose.look[0] + dx, pose.look[1], pose.look[2]], frames: pose.frames.map((f) => ({ ...f, right: [f.right[0] + dx, f.right[1], f.right[2]], left: [f.left[0] + dx, f.left[1], f.left[2]], x: f.x + dx })) };

const TRAVELS: readonly Action[] = ['idle', 'art', 'serve', 'hand'];
export const poseFor = (action: Action, rim: number, target: number): Pose => shift(localPose(action, rim, target), TRAVELS.includes(action) ? stage.corner : 0);

/** `rim` is the height of the glass being filled and `target` the syrup bottle in use. */
function localPose(action: Action, rim: number, target: number): Pose {
  const drink: Vec = [SPOT.drink[0], rim * 0.6, SPOT.drink[2]];
  switch (action) {
    case 'hand':
      return handPose();
    case 'idle':
      return { look: drink, frames: [{ t: 0, ...REST }] };
    case 'place':
      return {
        item: 'vessel', look: drink,
        frames: [
          { t: 0, right: [1.0, 2.6, 0.2], left: LEFT_REST, x: 2.6 },
          { t: 1, right: [2.0, 0.95, 1.15], left: LEFT_REST, x: 2.7 },
          { t: 1.3, right: [2.0, 0.95, 1.15], left: LEFT_REST, x: 2.7 },
          { t: 1.8, ...REST },
        ],
      };
    case 'carry': {
      const [a, b] = [stage.from, stage.corner];
      const way = Math.sign(b - a);
      return {
        item: 'vessel', look: [b + 2.7 + way * 3, 3, 1],
        frames: [
          { t: 0, right: [a + 2, 0.95, 1.1], left: [a + 4.2, 0.75, -0.4], x: a + 2.85 },
          { t: 0.4, right: [a + 1.9, 2.4, 0.4], left: [a + 4.2, 1.2, -0.9], x: a + 2.85 },
          { t: 1.95, right: [b + 1.9, 2.4, 0.4], left: [b + 4.2, 1.2, -0.9], x: b + 2.85 },
          { t: 2.3, right: [b + 2, 0.95, 1.15], left: [b + 4.2, 0.75, -0.4], x: b + 2.85 },
          { t: 2.6, right: [b + 1.35, 0.75, -0.55], left: [b + 4.35, 0.75, -0.55], x: b + 2.85 },
        ],
      };
    }
    case 'beans':
      return {
        look: [8.2, 5, -0.6], pour: [1, 2.1],
        frames: [
          { t: 0, ...REST },
          { t: 0.8, right: [6.9, 5.3, 0.9], left: [8.6, 4.9, 0.4], x: 6.1, tilt: 0.3 },
          { t: 1.1, right: [7.3, 6.0, 0.7], left: [8.8, 5.1, 0.3], x: 6.2, tilt: 1.8 },
          { t: 2.1, right: [7.3, 6.1, 0.7], left: [8.8, 5.1, 0.3], x: 6.2, tilt: 2.05 },
          { t: 2.8, ...REST },
        ],
      };
    case 'grind':
      return {
        item: 'portafilter', grip: [true, true], palms: ['down', 'in'], look: [8.2, 1.9, 0.4], busy: [0.012, 0.01, 40],
        frames: [
          { t: 0, right: [1.6, 2, 1], left: LEFT_REST, x: 3 },
          { t: 0.8, right: [6.4, 2.0, 1.1], left: [8.3, 3.0, 0.75], x: 6.2 },
          { t: 2.6, right: [6.4, 2.0, 1.1], left: [8.3, 3.0, 0.75], x: 6.2 },
          { t: 3, right: [5.2, 1.6, 1.3], left: [6.6, 1.4, 0.9], x: 5.2 },
        ],
      };
    case 'tamp':
      return {
        item: 'portafilter', grip: [true, true], palms: ['down', 'down'], look: [4.5, 0.8, 1.2],
        frames: [
          { t: 0, right: [4.2, 1.9, 1.3], left: [6.2, 1.6, 0.8], x: 4.6 },
          { t: 0.6, right: [4.5, 2.85, 1.2], left: [6.0, 0.7, 1.55], x: 4.5 },
          { t: 1.1, right: [4.5, 2.25, 1.2], left: [6.0, 0.7, 1.55], x: 4.5 },
          { t: 1.6, right: [4.5, 2.22, 1.2], left: [6.0, 0.7, 1.55], x: 4.5 },
          { t: 2.0, right: [4.5, 2.85, 1.2], left: [6.0, 0.7, 1.55], x: 4.5 },
          { t: 2.6, right: [3.2, 1.9, 1.3], left: [4.9, 1.2, 0.6], x: 3.6 },
        ],
      };
    case 'lock':
      return {
        item: 'portafilter', palms: ['down', 'down'], look: [-2.6, 3.3, 0.6],
        frames: [
          { t: 0, right: [2.4, 2.2, 1.4], left: LEFT_REST, x: 3 },
          { t: 0.8, right: [-1.1, 3.3, 1.75], left: [3.3, 0.75, -0.7], x: 1.3 },
          { t: 1.3, right: [-1.4, 3.5, 0.78], left: [3.3, 0.75, -0.7], x: 1.3 },
          { t: 1.6, right: [-0.6, 3.0, 0.9], left: [3.4, 0.75, -0.7], x: 1.5 },
        ],
      };
    case 'brew':
      return { look: [-3.2, 1.8, 0.2], frames: [{ t: 0, right: [0.1, 0.75, 0.1], left: [3.1, 0.75, -0.5], x: 1.5 }] };
    case 'steam':
      // Left hand on the handle, right palm against the side to feel the heat.
      return { item: 'pitcher', palms: ['in', 'in'], grip: [false, true], look: [-0.15, 1.8, -0.5], frames: [{ t: 0, right: [-0.8, 1.3, -0.5], left: [0.95, 1.52, -0.6], x: 1.45 }] };
    case 'whisk':
      return { item: 'whisk', palms: ['in', 'in'], grip: [true, false], look: [1.2, 1.2, 1], busy: [0.05, 0.1, 9], frames: [{ t: 0, right: [0.85, 3.1, 0.8], left: [2.1, 1.0, 0.9], x: 2.1 }] };
    case 'pump': {
      const [x, , z] = SPOT.syrup(target);
      const up: Vec = [x - 0.25, 3.35, z - 0.15];
      const down: Vec = [x - 0.25, 3.02, z - 0.15];
      const left: Vec = [x + 2.2, 0.8, -0.4];
      return {
        look: [x, 1.8, z],
        frames: [
          { t: 0, right: [x - 0.7, 3, 0.8], left, x: x + 1 },
          { t: 0.35, right: up, left, x: x + 1 },
          { t: 0.6, right: down, left, x: x + 1 },
          { t: 0.95, right: up, left, x: x + 1 },
          { t: 1.3, right: [x - 0.6, 3.1, 0.9], left, x: x + 1 },
        ],
      };
    }
    case 'ice':
      return {
        item: 'scoop', look: drink, pour: [1.2, 1.7],
        frames: [
          { t: 0, right: [1.6, 2.2, -0.9], left: LEFT_REST, x: 2.2, tilt: -0.3 },
          { t: 0.4, right: [1.1, 1.9, -0.9], left: LEFT_REST, x: 2.1, tilt: 0.5 },
          { t: 0.8, right: [1.2, 2.2, 0.7], left: LEFT_REST, x: 2.3, tilt: -0.2 },
          { t: 1.2, right: [1.6, rim + 1, 1.1], left: LEFT_REST, x: 2.7, tilt: 0.2 },
          { t: 1.45, right: [1.75, rim + 1, 1.1], left: LEFT_REST, x: 2.7, tilt: 1 },
          { t: 1.75, right: [1.7, rim + 1, 1.1], left: LEFT_REST, x: 2.7, tilt: 1 },
          { t: 2.2, ...REST },
        ],
      };
    case 'water':
      return { item: 'kettle', look: drink, pour: [1, 2], frames: pourFrom(rim + 1, 0.75, 2.6, -1.15) };
    case 'tonic':
      return { item: 'bottle', look: drink, pour: [1, 2], frames: pourFrom(rim + 0.3, 1.75, 2.6) };
    case 'milk':
      return { item: 'jug', look: drink, pour: [1, 2.15], frames: pourFrom(rim + 0.35, 1, 2.8, -0.15) };
    case 'espresso':
      return { item: 'shot', look: drink, pour: [1, 1.95], frames: pourFrom(rim + 0.1, 1.15, 2.6) };
    case 'foam':
      return { item: 'spoon', look: drink, pour: [1, 1.7], frames: pourFrom(rim + 0.1, 0.8, 2.4, -0.2) };
    case 'art': {
      // The jug traces the pattern: canvas up is away from us.
      const [sx, sy] = artPour.spout;
      const over: Vec = [1.5 + sx * 0.5, rim + 0.95, 1 + sy * 0.5];
      const left: Vec = [3.65, 0.9, 1.1];
      return {
        item: 'jug', look: [2.7, rim, 1], pour: [1, 6],
        frames: [
          { t: 0, ...REST },
          { t: 0.9, right: over, left, x: 2.8, tilt: 0.5 },
          { t: 1.2, right: over, left, x: 2.8, tilt: 1.05 },
          { t: 5.9, right: over, left, x: 2.8, tilt: 1.15 },
          { t: 6.3, right: [1.4, rim + 1.2, 1], left, x: 2.85, tilt: 0 },
          { t: 7, ...REST },
        ],
      };
    }
    case 'shake':
      return {
        item: 'shaker', palms: ['in', 'in'], grip: [false, false], look: [2.7, 5.2, 1.4], busy: [0.55, 0, 19],
        frames: [
          { t: 0, right: [1.9, 3, 1.2], left: [3.5, 3, 1.2], x: 2.8 },
          { t: 0.5, right: [2.05, 5.0, 1.5], left: [3.4, 4.4, 1.5], x: 2.8, tilt: 0.5 },
          { t: 2.5, right: [2.05, 5.0, 1.5], left: [3.4, 4.4, 1.5], x: 2.8, tilt: 0.5 },
          { t: 3.2, right: [1.9, 2.6, 1.2], left: [3.6, 2, 1.1], x: 2.8 },
        ],
      };
    case 'serve':
      return {
        // Meets your eye while sliding the drink across.
        palms: ['in', 'in'], look: [2.7, 7, 12],
        frames: [
          { t: 0, right: [1.9, 0.75, 1.1], left: [3.5, 0.75, 1.1], x: 2.75 },
          { t: 0.9, right: [1.9, 0.75, 2.1], left: [3.5, 0.75, 2.1], x: 2.75 },
          { t: 1.4, right: [1.8, 0.95, 1.9], left: [3.6, 0.95, 1.9], x: 2.75 },
          { t: 2.2, ...REST },
        ],
      };
  }
}

/**
 * Smooth curve through keyframes. The hand keeps its speed through a passing frame and
 * comes to rest wherever two frames hold the same value, the way a real reach does.
 */
function curve(frames: Frame[], i: number, time: number, read: (f: Frame) => number): number {
  const [a, b] = [frames[i]!, frames[i + 1]];
  if (!b) return read(a);
  const span = b.t - a.t;
  const slope = (read(b) - read(a)) / span;
  const tangent = (other: Frame | undefined, near: Frame) => {
    if (!other) return 0;
    const s = (read(near) - read(other)) / (near.t - other.t);
    return s * slope <= 0 ? 0 : (2 * s * slope) / (s + slope);
  };
  const [m0, m1] = [tangent(frames[i - 1], a) * span, tangent(frames[i + 2], b) * span];
  const u = Math.min(1, Math.max(0, (time - a.t) / span));
  const [u2, u3] = [u * u, u * u * u];
  return (2 * u3 - 3 * u2 + 1) * read(a) + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * read(b) + (u3 - u2) * m1;
}

export function sample(frames: Frame[], time: number): Required<Frame> {
  let i = 0;
  while (i < frames.length - 1 && frames[i + 1]!.t <= time) i++;
  const get = (read: (f: Frame) => number) => curve(frames, i, time, read);
  return {
    t: time,
    right: [get((f) => f.right[0]), get((f) => f.right[1]), get((f) => f.right[2])],
    left: [get((f) => f.left[0]), get((f) => f.left[1]), get((f) => f.left[2])],
    x: get((f) => f.x),
    tilt: get((f) => f.tilt ?? 0),
  };
}

/** Shared per-frame results, so the held item and the glass can follow the hands. */
export const hands = { right: [...REST.right] as Vec, left: [...REST.left] as Vec, tilt: 0 };
