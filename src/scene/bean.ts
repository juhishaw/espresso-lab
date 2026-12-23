/** A coffee bean, big enough to see the wrinkles on: domed at the back, flat in front, with a bent seam. */
import { SphereGeometry } from 'three';

/** The seam wanders in an S, as it does on real beans. */
const seam = (y: number) => Math.sin(y * 2.6) * 0.1;

/** One half, about 2 units tall. 0 is the right half and 1 the left; together they close up. */
export function beanHalf(side: 0 | 1): SphereGeometry {
  const g = new SphereGeometry(1, 80, 80, side * Math.PI + Math.PI / 2, Math.PI);
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const lip = z > 0 ? Math.exp(-((x / 0.15) ** 2)) * 0.34 : 0;
    // Shallow folds that run along the bean and gather at the ends.
    const folds = (Math.sin(x * 17 + Math.sin(y * 5) * 1.6) * 0.5 + Math.sin(x * 9 - y * 7 + z * 6) * 0.35 + Math.sin(y * 21 + x * 11) * 0.18) * 0.017 * (0.5 + Math.abs(y));
    const r = 1 + folds;
    p.setXYZ(i, (x * 0.7 + seam(y) * (1 - Math.abs(x))) * r, y * r, z * (z > 0 ? 0.4 : 0.6) * (1 - lip) * r);
  }
  g.computeVertexNormals();
  return g;
}

/** A whole bean at everyday size, light enough to draw by the hundred. Lies on its back, seam up. */
export function smallBean(round = 22): SphereGeometry {
  const g = new SphereGeometry(1, round, Math.round(round * 0.7));
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const groove = y > 0 ? Math.exp(-(((z - Math.sin(x * 2.6) * 0.1) / 0.16) ** 2)) * 0.3 * (1 - x * x * 0.6) : 0;
    p.setXYZ(i, x, y * (y > 0 ? 0.4 : 0.58) - groove, z * 0.7);
  }
  g.computeVertexNormals();
  return g;
}
