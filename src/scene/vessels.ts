/** Glassware dimensions. The inside is described by radius at each height. */
import type { VesselId } from '../model/drinks';

interface GlassSpec {
  /** Bottom of the liquid and the rim, measured from the counter. */
  floor: number;
  height: number;
  /** Inside radius from floor (0) to rim (1). */
  inside: [at: number, radius: number][];
  handle?: { y: number; size: number };
  stem?: boolean;
}

export const GLASS: Record<VesselId, GlassSpec> = {
  demitasse: { floor: 0.12, height: 1, inside: [[0, 0.3], [0.08, 0.4], [1, 0.46]], handle: { y: 0.58, size: 0.2 } },
  cup: { floor: 0.13, height: 1.3, inside: [[0, 0.3], [0.1, 0.46], [0.4, 0.66], [1, 0.82]], handle: { y: 0.82, size: 0.25 } },
  tall: { floor: 0.15, height: 2.05, inside: [[0, 0.42], [0.05, 0.48], [1, 0.6]], handle: { y: 1.1, size: 0.38 } },
  highball: { floor: 0.17, height: 2.55, inside: [[0, 0.44], [0.04, 0.48], [1, 0.58]] },
  coupe: { floor: 1.2, height: 1.95, inside: [[0, 0.08], [0.12, 0.42], [0.45, 0.74], [1, 0.88]], stem: true },
};

/** Inside radius at a share of the depth. */
export function radiusAt(vessel: VesselId, share: number): number {
  const { inside } = GLASS[vessel];
  for (let i = 1; i < inside.length; i++) {
    const [a, b] = [inside[i - 1]!, inside[i]!];
    if (share <= b[0]) return a[1] + ((b[1] - a[1]) * (share - a[0])) / (b[0] - a[0]);
  }
  return inside.at(-1)![1];
}
