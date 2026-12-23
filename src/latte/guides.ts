/**
 * Latte art guides: what to trace, and how closely a pour matches.
 *
 * Scoring compares the cup with a reference that the same simulator pours using ideal
 * technique. Every guide is therefore achievable, and a plain blob cannot win.
 * Coordinates are cup units: centre (0, 0), rim at distance 1.
 */
import { clamp } from '../model/extraction';
import { GRID, MilkSurface, PITCHER, type Point } from './milkSim';

export type GuideName = 'heart' | 'tulip' | 'rosetta' | 'free';
export type ShapeName = Exclude<GuideName, 'free'>;

/** One continuous pour: visit `path` in `seconds`. */
interface Pour {
  path: Point[];
  seconds: number;
}

interface Guide {
  /** Outline of the finished pattern, as an SVG path. */
  outline: string;
  pours: Pour[];
}

export const GUIDES: Record<ShapeName, Guide> = {
  heart: {
    outline: 
      'M0-.3C-.06-.42-.14-.56-.26-.56C-.46-.54-.6-.3-.6-.05C-.6.25-.4.42-.15.54C-.08.58-.04.66 0 .73' +
      'C.04.66.08.58.15.54C.4.42.6.25.6-.05C.6-.3.46-.54.26-.56C.14-.56.06-.42 0-.3Z',
    pours: [
      { path: [[0, -0.05]], seconds: 6.5 },
      { path: [[0, -0.75], [0, 0.72]], seconds: 0.7 },
    ],
  },
  tulip: {
    outline: 
      'M-.53-.32C-.64-.1-.68.2-.55.45C-.44.66-.2.76 0 .8C.2.76.44.66.55.45C.68.2.64-.1.53-.32C.56-.05.5.2.33.33C.2.43.1.44 0 .58C-.1.44-.2.43-.33.33C-.5.2-.56-.05-.53-.32Z' +
      'M-.38-.52C-.5-.3-.53-.05-.45.12C-.35.32-.1.36 0 .52C.1.36.35.32.45.12C.53-.05.5-.3.38-.52C.43-.3.38-.1.25-.02C.12.06.06.08 0 .19C-.06.08-.12.06-.25-.02C-.38-.1-.43-.3-.38-.52Z' +
      'M0-.34C-.06-.46-.12-.57-.21-.57C-.32-.55-.36-.38-.33-.26C-.28-.05-.08-.06 0 .12C.08-.06.28-.05.33-.26C.36-.38.32-.55.21-.57C.12-.57.06-.46 0-.34Z',
    pours: [
      { path: [[0, 0.22]], seconds: 3.4 },
      { path: [[0, -0.08]], seconds: 2.6 },
      { path: [[0, -0.36]], seconds: 1.8 },
      { path: [[0, -0.75], [0, 0.78]], seconds: 0.7 },
    ],
  },
  rosetta: {
    outline: 
      'M0-.32C-.06-.44-.12-.52-.2-.5C-.34-.4-.46-.1-.47.16C-.47.42-.2.5 0 .7' +
      'C.2.5.47.42.47.16C.46-.1.34-.4.2-.5C.12-.52.06-.44 0-.32Z',
    pours: [
      {
        path: [
          [-0.34, 0.46], [0.38, 0.36], [-0.44, 0.22], [0.44, 0.1], [-0.4, -0.03],
          [0.36, -0.15], [-0.3, -0.27], [0.24, -0.38], [-0.14, -0.48], [0, -0.58],
        ],
        seconds: 7.5,
      },
      { path: [[0, -0.75], [0, 0.78]], seconds: 0.7 },
    ],
  },
};

const REFERENCE_SIZE = 128;

/** Pour a list of strokes at 30 steps a second. */
export function pourAll(pours: Pour[], size: number): MilkSurface {
  const surface = new MilkSurface(size);
  const dt = 1 / 30;
  let milk = PITCHER;
  for (const { path, seconds } of pours) {
    const steps = Math.round(seconds / dt);
    let from = path[0]!;
    for (let i = 1; i <= steps; i++) {
      const to = along(path, i / steps);
      milk -= surface.stroke(from, to, dt, milk, i === 1);
      from = to;
    }
  }
  return surface;
}

/** Point at fraction `t` of a polyline's length. */
function along(path: Point[], t: number): Point {
  const lengths = path.slice(1).map(([x, y], i) => Math.hypot(x - path[i]![0], y - path[i]![1]));
  let left = lengths.reduce((a, b) => a + b, 0) * t;
  for (let i = 0; i < lengths.length; i++) {
    const length = lengths[i]!;
    if (left <= length || i === lengths.length - 1) {
      const f = Math.min(1, left / length);
      const [a, b] = [path[i]!, path[i + 1]!];
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    }
    left -= length;
  }
  return path[0]!;
}

/** Average milk coverage in a coarse grid of cells, so near misses still count. */
function coverage(field: Float32Array, size: number): Float32Array {
  const CELLS = 24;
  const cells = new Float32Array(CELLS * CELLS);
  const perCell = (size / CELLS) ** 2;
  for (let row = 0; row < size; row++)
    for (let col = 0; col < size; col++)
      cells[((row * CELLS) / size | 0) * CELLS + ((col * CELLS) / size | 0)]! += field[row * size + col]! / perCell;
  return cells;
}

/** 1 when two coverage maps are identical, 0 when they share nothing. */
function similarity(a: Float32Array, b: Float32Array, weights: Float32Array): number {
  let difference = 0;
  let total = 0;
  for (let i = 0; i < a.length; i++) {
    difference += Math.abs(a[i]! - b[i]!) * weights[i]!;
    total += (a[i]! + b[i]!) * weights[i]!;
  }
  return total > 0 ? 1 - difference / total : 0;
}

/** Coverage of a plain round pool, without having to pour it. */
function discCoverage(radius: number): Float32Array {
  const size = REFERENCE_SIZE;
  const field = new Float32Array(size * size);
  for (let i = 0; i < field.length; i++) {
    const x = ((i % size) + 0.5) * (2 / size) - 1;
    const y = (((i / size) | 0) + 0.5) * (2 / size) - 1;
    if (Math.hypot(x, y) < radius) field[i] = 1;
  }
  return coverage(field, size);
}

interface Reference {
  cells: Float32Array;
  /** High where the pattern differs from a blob: the notch, the point, the gaps. */
  weights: Float32Array;
  /** How similar a plain round blob is. Anything at or below this earns little. */
  blob: number;
}
const references = new Map<ShapeName, Reference>();

function referenceFor(name: ShapeName): Reference {
  let reference = references.get(name);
  if (!reference) {
    const cells = coverage(pourAll(GUIDES[name].pours, REFERENCE_SIZE).field, REFERENCE_SIZE);
    const flat = new Float32Array(cells.length).fill(1);
    // The laziest pour is a round pool. Find the size that would fool a naive comparison
    // best, then make the places where it differs from the real pattern count the most.
    const discs = [0.35, 0.42, 0.49, 0.56, 0.63, 0.7].map(discCoverage);
    const closest = discs.reduce((best, d) => (similarity(d, cells, flat) > similarity(best, cells, flat) ? d : best));
    const weights = cells.map((c, i) => 0.1 + Math.abs(c - closest[i]!));
    reference = { cells, weights, blob: Math.max(...discs.map((d) => similarity(d, cells, weights))) };
    references.set(name, reference);
  }
  return reference;
}

/** How well the cup matches a guide, 0..100. A plain blob lands near 40. */
export function scoreGuide(field: Float32Array, name: ShapeName): number {
  const { cells, weights, blob } = referenceFor(name);
  const s = similarity(coverage(field, GRID), cells, weights);
  // Full marks at 80% of the way from blob to perfect: nobody repeats a pour to the pixel.
  const score = s < blob ? (s / blob) * 40 : 40 + ((s - blob) / ((1 - blob) * 0.8)) * 60;
  return Math.round(clamp(score, 0, 100));
}
