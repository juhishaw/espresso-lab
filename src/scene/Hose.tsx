/** A rubber-hose arm, straight out of an old cartoon: one bent tube from shoulder to mitten. */
import { useMemo, useImperativeHandle, type Ref } from 'react';
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Vector3 } from 'three';

const RINGS = 16;
const SIDES = 12;
export interface HoseHandle {
  set: (from: Vector3, to: Vector3, bend: Vector3) => void;
}

export function Hose({ ref, radius, colour }: { ref: Ref<HoseHandle>; radius: number; colour: string }) {
  const { geometry, set } = useMemo(() => {
    const geometry = new BufferGeometry();
    const position = new BufferAttribute(new Float32Array((RINGS + 1) * (SIDES + 1) * 3), 3).setUsage(DynamicDrawUsage);
    const normal = new BufferAttribute(new Float32Array((RINGS + 1) * (SIDES + 1) * 3), 3).setUsage(DynamicDrawUsage);
    const index: number[] = [];
    for (let r = 0; r < RINGS; r++)
      for (let s = 0; s < SIDES; s++) {
        const a = r * (SIDES + 1) + s;
        index.push(a, a + 1, a + SIDES + 1, a + 1, a + SIDES + 2, a + SIDES + 1);
      }
    geometry.setAttribute('position', position);
    geometry.setAttribute('normal', normal);
    geometry.setIndex(index);
    const [mid, p, tangent, side, up] = Array.from({ length: 5 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3];
    const set: HoseHandle['set'] = (a, c, bend) => {
      mid.addVectors(a, c).multiplyScalar(0.5).add(bend);
      side.set(0.31, 0.17, 0.93);
      for (let r = 0; r <= RINGS; r++) {
        const t = r / RINGS;
        const [k0, k1, k2] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
        p.set(0, 0, 0).addScaledVector(a, k0).addScaledVector(mid, k1).addScaledVector(c, k2);
        tangent.set(0, 0, 0).addScaledVector(a, -2 * (1 - t)).addScaledVector(mid, 2 - 4 * t).addScaledVector(c, 2 * t).normalize();
        // Carry the frame along the curve, so the tube never twists.
        side.addScaledVector(tangent, -side.dot(tangent)).normalize();
        up.crossVectors(tangent, side);
        for (let s = 0; s <= SIDES; s++) {
          const angle = (s / SIDES) * Math.PI * 2;
          const [x, y] = [Math.cos(angle), Math.sin(angle)];
          const i = r * (SIDES + 1) + s;
          const [nx, ny, nz] = [side.x * x + up.x * y, side.y * x + up.y * y, side.z * x + up.z * y];
          normal.setXYZ(i, nx, ny, nz);
          position.setXYZ(i, p.x + nx * radius, p.y + ny * radius, p.z + nz * radius);
        }
      }
      position.needsUpdate = normal.needsUpdate = true;
    };
    return { geometry, set };
  }, [radius]);
  useImperativeHandle(ref, () => ({ set }), [set]);
  return <mesh geometry={geometry} castShadow frustumCulled={false}><meshStandardMaterial color={colour} roughness={0.8} side={2} /></mesh>;
}
