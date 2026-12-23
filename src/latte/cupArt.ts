/**
 * The art on the finished drink. The barista pours it with the same simulator you use in
 * latte art mode, a little faster than real time, and your own pour can be placed here too.
 */
import type { Rgb } from '../model/coffeeColour';
import { GUIDES, type ShapeName } from './guides';
import { createGrain, GRID, MilkSurface, PITCHER, type Point } from './milkSim';

const STEP = 1 / 30;
/** Where the milk lands during the pour, for the barista's jug. */
export const artPour = { spout: [0, 0] as Point, version: 0, drawn: false };

let surface = new MilkSurface();
let queue: { from: Point; to: Point; first: boolean }[] = [];
let total = 0;
let milk = PITCHER;
let grain: Float32Array | null = null;

export function clearArt(): void {
  surface = new MilkSurface();
  queue = [];
  artPour.drawn = false;
  artPour.version++;
}

export function beginArt(shape: ShapeName): void {
  clearArt();
  milk = PITCHER;
  for (const { path, seconds } of GUIDES[shape].pours) {
    const steps = Math.round(seconds / STEP);
    let from = path[0]!;
    for (let i = 1; i <= steps; i++) {
      const spot = (i / steps) * (path.length - 1);
      const a = path[Math.floor(spot)]!;
      const b = path[Math.min(path.length - 1, Math.floor(spot) + 1)]!;
      const f = spot % 1;
      const to: Point = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
      queue.push({ from, to, first: i === 1 });
      from = to;
    }
  }
  total = queue.length;
  artPour.drawn = true;
}

/** Pour up to `progress` (0 to 1) of the pattern. */
export function advanceArt(progress: number): void {
  const left = Math.floor(total * (1 - Math.min(1, progress)));
  while (queue.length > left) {
    const { from, to, first } = queue.shift()!;
    milk -= surface.stroke(from, to, STEP, milk, first);
    artPour.spout = to;
    artPour.version++;
  }
}

/** Put a hand-poured pattern on the drink. */
export function placeArt(field: Float32Array): void {
  clearArt();
  surface.field.set(field);
  artPour.drawn = true;
}

export function paintArt(image: ImageData, crema: Rgb): void {
  grain ??= createGrain();
  surface.render(image.data, crema, grain);
}
export const ART_SIZE = GRID;
