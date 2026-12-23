/**
 * A tiny sculpting kit. (Distances use Math.sqrt: Math.hypot is many times slower, and
 * these functions run millions of times.) Shapes are signed distance functions, blended like clay with
 * `blend`, then turned into a smooth mesh with naive surface nets. It runs at build
 * time (scripts/sculpt.mjs), so it returns plain arrays and does not need Three.js. This is how the
 * barista gets a real face and folded cloth without downloading a model.
 */

export type Rgb3 = [number, number, number];
export interface MeshData {
  position: Float32Array;
  normal: Float32Array;
  color: Float32Array | null;
  index: Uint32Array;
}
type P = readonly [number, number, number];
export type Sdf = (x: number, y: number, z: number) => number;

export const ellipsoid = ([cx, cy, cz]: P, [rx, ry, rz]: P): Sdf => (x, y, z) => {
  const a = (x - cx) / rx;
  const b = (y - cy) / ry;
  const c = (z - cz) / rz;
  const k0 = Math.sqrt(a * a + b * b + c * c);
  const k1 = Math.sqrt((a / rx) ** 2 + (b / ry) ** 2 + (c / rz) ** 2);
  return k1 === 0 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};

/** Rod with a different radius at each end. */
export const rod = ([ax, ay, az]: P, [bx, by, bz]: P, r1: number, r2 = r1): Sdf => {
  const [dx, dy, dz] = [bx - ax, by - ay, bz - az];
  const len2 = dx * dx + dy * dy + dz * dz;
  return (x, y, z) => {
    const h = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / len2));
    const u = x - ax - dx * h;
    const v = y - ay - dy * h;
    const w = z - az - dz * h;
    return Math.sqrt(u * u + v * v + w * w) - (r1 + (r2 - r1) * h);
  };
};

/** Union with a soft seam of width k. */
export const blend = (k: number, ...shapes: Sdf[]): Sdf => (x, y, z) => {
  let d = shapes[0]!(x, y, z);
  for (let i = 1; i < shapes.length; i++) {
    const e = shapes[i]!(x, y, z);
    const h = Math.max(k - Math.abs(d - e), 0) / k;
    d = Math.min(d, e) - (h * h * k) / 4;
  }
  return d;
};
/** Remove b from a, with a soft edge. */
export const carve = (k: number, a: Sdf, b: Sdf): Sdf => (x, y, z) => {
  const d = a(x, y, z);
  const e = -b(x, y, z);
  const h = Math.max(k - Math.abs(d - e), 0) / k;
  return Math.max(d, e) + (h * h * k) / 4;
};
/** The same shape on both sides of the body, rounded where they meet so there is no crease down the middle. */
export const mirror = (f: Sdf): Sdf => (x, y, z) => f(Math.sqrt(x * x + 0.003), y, z);

export function sculpt(f: Sdf, min: P, max: P, cell: number, paint?: (x: number, y: number, z: number) => Rgb3): MeshData {
  const n = [0, 1, 2].map((i) => Math.ceil((max[i]! - min[i]!) / cell) + 1) as [number, number, number];
  const at = (i: number, j: number, k: number) => i + n[0] * (j + n[1] * k);
  const field = new Float32Array(n[0] * n[1] * n[2]);
  // The value is a distance, so one sample can rule out a whole block of empty space.
  const BLOCK = 5;
  const clear = BLOCK * cell * 1.35;
  for (let bk = 0; bk < n[2]; bk += BLOCK)
    for (let bj = 0; bj < n[1]; bj += BLOCK)
      for (let bi = 0; bi < n[0]; bi += BLOCK) {
        const half = ((BLOCK - 1) / 2) * cell;
        const middle = f(min[0] + bi * cell + half, min[1] + bj * cell + half, min[2] + bk * cell + half);
        const far = Math.abs(middle) > clear;
        for (let k = bk; k < Math.min(n[2], bk + BLOCK); k++)
          for (let j = bj; j < Math.min(n[1], bj + BLOCK); j++)
            for (let i = bi; i < Math.min(n[0], bi + BLOCK); i++)
              field[at(i, j, k)] = far ? middle : f(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
      }

  const ids = new Int32Array(field.length).fill(-1);
  const [pos, nor, col, index]: [number[], number[], number[], number[]] = [[], [], [], []];
  // One vertex in every cell the surface passes through, at the average of its edge crossings.
  for (let k = 0; k < n[2] - 1; k++)
    for (let j = 0; j < n[1] - 1; j++)
      for (let i = 0; i < n[0] - 1; i++) {
        if (Math.abs(field[at(i, j, k)]!) > cell * 12) continue; // Generous, because blends can be steeper than a true distance.
        let [sx, sy, sz, count] = [0, 0, 0, 0];
        const corner = (c: number) => field[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]!;
        for (let c = 0; c < 8; c++)
          for (const bit of [1, 2, 4]) {
            if (c & bit) continue;
            const [a, b] = [corner(c), corner(c | bit)];
            if (a < 0 === b < 0) continue;
            const t = a / (a - b);
            sx += (c & 1) + (bit === 1 ? t : 0);
            sy += ((c >> 1) & 1) + (bit === 2 ? t : 0);
            sz += (c >> 2) + (bit === 4 ? t : 0);
            count++;
          }
        if (!count) continue;
        const [x, y, z] = [min[0] + (i + sx / count) * cell, min[1] + (j + sy / count) * cell, min[2] + (k + sz / count) * cell];
        ids[at(i, j, k)] = pos.length / 3;
        pos.push(x, y, z);
        const e = cell * 0.6;
        const g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)] as const;
        const l = Math.hypot(...g) || 1;
        nor.push(g[0] / l, g[1] / l, g[2] / l);
        if (paint) col.push(...paint(x, y, z));
      }
  // One quad for every grid edge the surface crosses.
  for (let k = 1; k < n[2] - 1; k++)
    for (let j = 1; j < n[1] - 1; j++)
      for (let i = 1; i < n[0] - 1; i++) {
        const inside = field[at(i, j, k)]! < 0;
        const quad = (a: number, b: number, c: number, d: number, flip: boolean) => (flip ? index.push(a, c, b, a, d, c) : index.push(a, b, c, a, c, d));
        if (inside !== field[at(i + 1, j, k)]! < 0) quad(ids[at(i, j - 1, k - 1)]!, ids[at(i, j, k - 1)]!, ids[at(i, j, k)]!, ids[at(i, j - 1, k)]!, !inside);
        if (inside !== field[at(i, j + 1, k)]! < 0) quad(ids[at(i - 1, j, k - 1)]!, ids[at(i - 1, j, k)]!, ids[at(i, j, k)]!, ids[at(i, j, k - 1)]!, !inside);
        if (inside !== field[at(i, j, k + 1)]! < 0) quad(ids[at(i - 1, j - 1, k)]!, ids[at(i, j - 1, k)]!, ids[at(i, j, k)]!, ids[at(i - 1, j, k)]!, !inside);
      }
  return { position: new Float32Array(pos), normal: new Float32Array(nor), color: paint ? new Float32Array(col) : null, index: new Uint32Array(index) };
}
