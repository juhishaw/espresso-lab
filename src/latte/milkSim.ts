/**
 * Latte art physics: mathematical marbling on a grid.
 *
 * Milk foam floats, so new milk does not cover old milk, it shoves it outward. That is
 * exactly what makes tulip layers and rosetta leaves. The classic marbling equation
 * describes it: a drop of radius r landing at c moves every other point p to
 *
 *     p' = c + (p − c) · sqrt(1 + r² / |p − c|²)
 *
 * which preserves area. We run it backwards: for each pixel, find where its colour came
 * from, then sample there. A second term drags the surface along with the moving stream,
 * which is how a fast final sweep cuts a heart.
 *
 * Coordinates are "cup units": (0, 0) is the centre and the rim is at distance 1.
 */
import type { Rgb } from '../model/coffeeColour';
import { clamp } from '../model/extraction';

/** Default grid resolution. Milk in a full pitcher and its flow are in r² units. */
export const GRID = 256;
export const PITCHER = 0.62;
const POUR_RATE = 0.055;
/** Crema carried in by the first drop of each pour. It becomes the line between layers. */
const CREMA_RING = 0.05;

export type Point = readonly [x: number, y: number];

interface Drop {
  x: number;
  y: number;
  /** Surface movement at the centre of the stream. */
  dx: number;
  dy: number;
  /** Milk and crema landing now, as r² of the marbling drop. */
  milk: number;
  crema: number;
  /** Radius of surface that the stream drags with it. */
  grip: number;
}

export class MilkSurface {
  /** 0 = crema, 1 = milk, one value per pixel. */
  field: Float32Array;
  private next: Float32Array;
  readonly size: number;

  constructor(size = GRID) {
    this.size = size;
    this.field = new Float32Array(size * size);
    this.next = new Float32Array(size * size);
  }

  clear(): void {
    this.field.fill(0);
  }

  /**
   * Pour along a short straight line for `dt` seconds. Returns the milk used.
   * Holding still floods one spot. Moving lays a thinner line, and a fast sweep adds
   * no milk at all: it only drags the surface along, so it cuts.
   */
  stroke(from: Point, to: Point, dt: number, available: number, firstDrop: boolean): number {
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const distance = Math.hypot(dx, dy);
    const speed = distance / dt;
    const quick = clamp((speed - 0.9) / 0.8, 0, 1);
    const milk = Math.min(available, ((POUR_RATE * dt) / (1 + (speed / 0.35) ** 1.6)) * (1 - quick));

    const pull = 0.95 - 0.25 * quick;

    // Long strokes are split up, so a quick flick draws a line and not two dots.
    const steps = clamp(Math.ceil(distance / 0.05), 1, 4);
    for (let i = 1; i <= steps; i++) {
      this.drop({
        x: from[0] + (dx * i) / steps,
        y: from[1] + (dy * i) / steps,
        dx: (dx / steps) * pull,
        dy: (dy / steps) * pull,
        milk: milk / steps,
        crema: firstDrop && i === 1 ? CREMA_RING : 0,
        grip: 0.06,
      });
    }
    return milk;
  }

  private drop({ x, y, dx, dy, milk, crema, grip }: Drop): void {
    const { field, next, size } = this;
    const toUnit = 2 / size;
    const toPixel = size / 2;
    const total = milk + crema;
    const gripScale = 1 / (2 * grip * grip);

    for (let row = 0; row < size; row++) {
      const qy = (row + 0.5) * toUnit - 1;
      for (let col = 0; col < size; col++) {
        const i = row * size + col;
        const qx = (col + 0.5) * toUnit - 1;
        const rim = qx * qx + qy * qy;
        if (rim >= 1) continue;

        const rx = qx - x;
        const ry = qy - y;
        const d2 = rx * rx + ry * ry;
        if (d2 < total) {
          next[i] = d2 < milk ? 1 : 0; // Inside the fresh drop.
          continue;
        }

        // Nothing moves at the cup wall, so fade all movement out near the rim.
        const wall = 1 - rim * rim;
        const push = (1 - Math.sqrt(1 - total / d2)) * wall;
        const drag = Math.exp(-d2 * gripScale) * wall;
        const moveX = rx * push + dx * drag;
        const moveY = ry * push + dy * drag;
        if (Math.abs(moveX) + Math.abs(moveY) < 0.00012) {
          next[i] = field[i]!;
          continue;
        }

        const v = this.sample((qx - moveX + 1) * toPixel - 0.5, (qy - moveY + 1) * toPixel - 0.5);
        // Resampling blurs a little every step. Nudging values away from 0.5 cancels it.
        next[i] = v + (2 * v - 1) * v * (1 - v) * 0.15;
      }
    }
    this.field = next;
    this.next = field;
  }

  /** Bilinear lookup in pixel coordinates. */
  private sample(px: number, py: number): number {
    const { size } = this;
    const cx = Math.min(size - 1.001, Math.max(0, px));
    const cy = Math.min(size - 1.001, Math.max(0, py));
    const x0 = cx | 0;
    const y0 = cy | 0;
    const fx = cx - x0;
    const fy = cy - y0;
    const i = y0 * size + x0;
    const f = this.field;
    return (f[i]! * (1 - fx) + f[i + 1]! * fx) * (1 - fy) + (f[i + size]! * (1 - fx) + f[i + size + 1]! * fx) * fy;
  }

  /** Paint into an RGBA buffer, with a soft sheen along the edges of the foam. */
  render(pixels: Uint8ClampedArray, crema: Rgb, grain: Float32Array): void {
    const { field: f, size } = this;
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        const i = row * size + col;
        const o = i * 4;
        const ux = ((col + 0.5) * 2) / size - 1;
        const uy = ((row + 0.5) * 2) / size - 1;
        const rim = ux * ux + uy * uy;
        if (rim > 1.02) {
          pixels[o + 3] = 0;
          continue;
        }
        const t = Math.min(1, Math.max(0, (f[i]! - 0.3) / 0.4));
        const milk = t * t * (3 - 2 * t);
        const right = f[i + 1] ?? f[i]!;
        const below = f[i + size] ?? f[i]!;
        const sheen = (f[i]! - right + (f[i]! - below)) * -26;
        // Crema collects in a darker ring against the cup.
        const shade = 1 - 0.42 * rim ** 5;
        const g = grain[i]!;
        pixels[o] = (crema[0] * g * (1 - milk) + 250 * milk) * shade + sheen;
        pixels[o + 1] = (crema[1] * g * (1 - milk) + 239 * milk) * shade + sheen;
        pixels[o + 2] = (crema[2] * g * (1 - milk) + 219 * milk) * shade + sheen;
        pixels[o + 3] = 255;
      }
    }
  }
}

/** Mottled brightness for the crema: a few octaves of smooth noise, built once. */
export function createGrain(): Float32Array {
  const grain = new Float32Array(GRID * GRID).fill(0.86);
  for (const [cells, strength] of [[7, 0.2], [19, 0.14], [60, 0.09]] as const) {
    const lattice = Array.from({ length: (cells + 2) ** 2 }, () => Math.random());
    for (let row = 0; row < GRID; row++) {
      for (let col = 0; col < GRID; col++) {
        const x = (col / GRID) * cells;
        const y = (row / GRID) * cells;
        const x0 = x | 0;
        const y0 = y | 0;
        const fx = (x - x0) ** 2 * (3 - 2 * (x - x0));
        const fy = (y - y0) ** 2 * (3 - 2 * (y - y0));
        const at = (a: number, b: number) => lattice[b * (cells + 2) + a]!;
        const value =
          (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
        grain[row * GRID + col]! += (value - 0.35) * strength;
      }
    }
  }
  return grain;
}
