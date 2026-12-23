/** Things bought with tips. See model/shop.ts. */
import { useMemo } from 'react';
import { AdditiveBlending } from 'three';
import { useShop } from '../store/useShop';
import { glowTexture } from './textures';

/** One of each at the espresso bar and one at the brew bar. */
const PLACES = [0, 34];

export function Decor() {
  const { plant, lamp } = useShop((s) => s.using);
  const pool = useMemo(glowTexture, []);
  return PLACES.map((at) => (
    <group key={at} position-x={at}>
      {plant !== 'noPlant' && <group position={[5.7, 0, -3.3]}>{plant === 'tulsi' ? <Tulsi /> : <Monstera />}</group>}
      {lamp === 'diya' && [2.2, 3.4, 4.6, 5.8].map((x) => (
        <group key={x} position={[x, 0, 4.55]}>
          <mesh position-y={0.12} rotation-x={Math.PI} castShadow><sphereGeometry args={[0.3, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.42]} /><meshStandardMaterial color="#b9603a" roughness={0.8} side={2} /></mesh>
          <mesh position-y={0.26} scale={[0.06, 0.15, 0.06]}><sphereGeometry args={[1, 16, 14]} /><meshBasicMaterial color="#ffc861" /></mesh>
          <mesh position={[0, 0.3, 0.1]}><planeGeometry args={[1.8, 1.8]} /><meshBasicMaterial map={pool} color="#ff9d3c" transparent opacity={0.45} blending={AdditiveBlending} depthWrite={false} /></mesh>
        </group>
      ))}
      {lamp === 'pendant' && [3.6, 9.4].map((x) => (
        <group key={x} position={[x, 7.6, -3.6]}>
          <mesh position-y={6}><cylinderGeometry args={[0.03, 0.03, 11, 8]} /><meshStandardMaterial color="#3a2115" /></mesh>
          <mesh position-y={0.35} castShadow><cylinderGeometry args={[0.16, 0.95, 0.9, 40, 1, true]} /><meshStandardMaterial color="#c79a55" metalness={0.95} roughness={0.3} side={2} /></mesh>
          <mesh><sphereGeometry args={[0.36, 24, 18]} /><meshStandardMaterial color="#fff2dc" emissive="#ffd9a0" emissiveIntensity={1.6} /></mesh>
          <mesh position={[0, -0.6, -0.4]}><planeGeometry args={[7, 7]} /><meshBasicMaterial map={pool} color="#ffcf8f" transparent opacity={0.3} blending={AdditiveBlending} depthWrite={false} /></mesh>
        </group>
      ))}
    </group>
  ));
}

const Pot = ({ r, h, colour }: { r: number; h: number; colour: string }) => (
  <group>
    <mesh position-y={h / 2} castShadow receiveShadow><cylinderGeometry args={[r, r * 0.72, h, 36]} /><meshStandardMaterial color={colour} roughness={0.85} /></mesh>
    <mesh position-y={h - 0.08} castShadow><cylinderGeometry args={[r * 1.1, r * 1.1, 0.2, 36]} /><meshStandardMaterial color={colour} roughness={0.85} /></mesh>
    <mesh position-y={h + 0.021}><cylinderGeometry args={[r * 0.95, r * 0.95, 0.02, 30]} /><meshStandardMaterial color="#3a2417" roughness={1} /></mesh>
  </group>
);

export function Tulsi() {
  // Spread by the golden angle, so leaves never line up.
  const leaves = useMemo(() => Array.from({ length: 70 }, (_, i) => { const a = i * 2.39996; const up = i / 70; const r = 0.15 + Math.sin(up * Math.PI) * 0.62; return { p: [Math.cos(a) * r, 1.35 + up * 1.7, Math.sin(a) * r] as const, a }; }), []);
  return (
    <group>
      <Pot r={0.75} h={1.1} colour="#b9693f" />
      {[-0.2, 0, 0.2].map((x) => <mesh key={x} position={[x, 1.9, 0]} rotation-z={-x * 0.9}><cylinderGeometry args={[0.025, 0.04, 1.7, 8]} /><meshStandardMaterial color="#6b5a34" /></mesh>)}
      {leaves.map(({ p, a }, i) => <mesh key={i} position={p} rotation={[0.5, -a, 0.3]} scale={[0.2, 0.05, 0.13]} castShadow><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color={i % 3 ? '#5d7f3c' : '#7a9a4c'} roughness={0.7} /></mesh>)}
    </group>
  );
}

export function Monstera() {
  return (
    <group>
      <Pot r={0.95} h={1.3} colour="#e6dac6" />
      {Array.from({ length: 9 }, (_, i) => {
        const a = i * 2.39996;
        const up = 2.4 + (i % 4) * 0.62;
        const out = 0.7 + (i % 3) * 0.35;
        return (
          <group key={i} rotation-y={a}>
            <mesh position={[out / 2, (1.3 + up) / 2, 0]} rotation-z={-Math.atan2(out, up - 1.3)}><cylinderGeometry args={[0.03, 0.04, Math.hypot(out, up - 1.3), 8]} /><meshStandardMaterial color="#4d6b38" /></mesh>
            {/* A heart: two overlapping lobes. */}
            <group position={[out + 0.35, up, 0]} rotation-z={-0.5}>
              {[-1, 1].map((s) => <mesh key={s} position-z={s * 0.24} rotation-y={s * 0.4} scale={[0.62, 0.045, 0.4]} castShadow><sphereGeometry args={[1, 22, 12]} /><meshStandardMaterial color={i % 2 ? '#3f6b45' : '#4f8053'} roughness={0.5} /></mesh>)}
            </group>
          </group>
        );
      })}
    </group>
  );
}
