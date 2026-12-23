/**
 * The giant bean: a gauge for the shot, and only there while one is pulling. It opens as the
 * coffee nears its sweet zone, glows while it is in it, and closes again if you go past.
 */
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { AdditiveBlending, SphereGeometry, Vector3, type Group, type Mesh, type MeshBasicMaterial, type MeshStandardMaterial } from 'three';
import { BEANS } from '../model/beans';
import { TARGET } from '../model/scoring';
import { live } from '../store/shotRunner';
import { useLab } from '../store/useLab';
import { useOrder } from '../store/useOrder';
import { smoothstep } from './layout';
import { damp } from './Person';
import { glowTexture } from './textures';

const pulling = () => { const { phase } = useLab.getState(); return useOrder.getState().station === 'espresso' && (phase === 'brewing' || phase === 'draining'); };
/** 0 is sour or bitter, 1 is the zone where it tastes sweet. */
function sweetness(): number {
  const pct = live.shot.extraction * 100;
  const { min, max } = TARGET.extraction;
  return smoothstep(min - 8, min, pct) * (1 - smoothstep(max, max + 1.5, pct));
}

/** One half, with the seam down the middle bent into the S that real beans have. */
function half(side: 0 | 1): SphereGeometry {
  const g = new SphereGeometry(1, 56, 56, side * Math.PI + Math.PI / 2, Math.PI);
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    // Round the lips of the seam inwards.
    const lip = Math.exp(-((x / 0.12) ** 2)) * 0.1;
    p.setXYZ(i, x * 0.72 + Math.sin(y * 2.6) * 0.1 * (1 - Math.abs(x)), y, z * 0.62 * (1 - lip));
  }
  g.computeVertexNormals();
  return g;
}

export function GiantBean({ calm }: { calm: boolean }) {
  const bean = useLab((s) => s.recipe.bean);
  const root = useRef<Group>(null);
  const turn = useRef<Group>(null);
  const halves = [useRef<Mesh>(null), useRef<Mesh>(null)];
  const core = useRef<MeshStandardMaterial>(null);
  const halo = useRef<Mesh>(null);
  const shapes = useMemo(() => [half(0), half(1)], []);
  const pool = useMemo(glowTexture, []);
  const m = useRef({ open: 0, size: 0, spin: 0 }).current;
  const v = useMemo(() => ({ look: new Vector3(), right: new Vector3(), up: new Vector3(), at: new Vector3() }), []);

  useFrame(({ camera, size }, delta) => {
    if (!root.current || !turn.current || !core.current || !halo.current) return;
    const dt = Math.min(delta, 0.05);
    camera.getWorldDirection(v.look);
    v.right.setFromMatrixColumn(camera.matrixWorld, 0);
    v.up.setFromMatrixColumn(camera.matrixWorld, 1);
    // Far enough to stay behind the bar. Its size is a share of the picture at that distance.
    const far = 46;
    const tall = 2 * far * Math.tan(((camera as unknown as { fov: number }).fov * Math.PI) / 360);
    const wide = (tall * size.width) / size.height;
    v.at.copy(camera.position).addScaledVector(v.look, far).addScaledVector(v.right, wide * (wide > tall * 1.8 ? 0.38 : 0.19)).addScaledVector(v.up, tall * (wide > tall * 1.8 ? -0.03 : 0.06));
    root.current.position.copy(v.at);
    root.current.quaternion.copy(camera.quaternion);
    m.size = damp(m.size, !pulling() ? 0 : Math.min(tall, wide * 1.15) * (wide > tall * 1.8 ? 0.19 : 0.28), calm ? 1e3 : 4, dt);
    root.current.scale.setScalar(Math.max(m.size, 0.001));
    root.current.visible = m.size > 0.1;

    m.open = damp(m.open, pulling() ? sweetness() : 0, calm ? 1e3 : 3.2, dt);
    if (!calm) m.spin += dt * (0.16 + m.open * 0.25);
    // Swings to and fro, so the seam is always more or less in view.
    turn.current.rotation.set(0.1, -0.12 + Math.sin(m.spin) * 0.4, -0.42 + Math.sin(m.spin * 0.7) * 0.05);
    halves.forEach((h, i) => {
      const s = i ? -1 : 1; // half(0) is the right one
      h.current?.position.set(s * (0.012 + m.open * 0.24), 0, 0);
      h.current?.rotation.set(0, 0, -s * m.open * 0.16);
    });
    core.current.emissiveIntensity = m.open ** 3 * 1.1;
    halo.current.visible = m.open > 0.01;
    (halo.current.material as MeshBasicMaterial).opacity = m.open ** 3 * 0.6;
  });

  return (
    <group ref={root}>
      <mesh ref={halo} position-z={-1}><planeGeometry args={[6, 6]} /><meshBasicMaterial map={pool} color="#e79a45" transparent depthWrite={false} blending={AdditiveBlending} /></mesh>
      <group ref={turn}>
        {shapes.map((g, i) => <mesh key={i} ref={halves[i]} geometry={g}><meshPhysicalMaterial color={BEANS[bean].colour} roughness={0.46} clearcoat={0.35} clearcoatRoughness={0.5} side={2} /></mesh>)}
        <mesh scale={[0.6, 0.9, 0.5]}><sphereGeometry args={[1, 40, 30]} /><meshStandardMaterial ref={core} color="#2a1207" emissive="#ff7a1c" emissiveIntensity={0} roughness={0.8} /></mesh>
      </group>
    </group>
  );
}
