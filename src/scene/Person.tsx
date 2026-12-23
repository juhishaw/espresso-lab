/** The parts every person shares: a head that can look, blink and smile, and arms that reach. */
import { useMemo, type RefObject } from 'react';
import { Color, Matrix4, Quaternion, Vector2, Vector3, type BufferGeometry, type Group } from 'three';
import type { Vec } from './poses';
import type { Figure } from './useFigure';

const UPPER = 3.35;
const FORE = 3.05;
const PALM = 0.75;
export const SHOULDER = { x: 1.78, y: 5.45, z: -0.12 };
const DOWN = new Vector3(0, -1, 0);
export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
export const damp = (from: number, to: number, rate: number, dt: number) => from + (to - from) * (1 - Math.exp(-rate * dt));
export type Side = 'right' | 'left';

// Bottom to top, so the surface faces outwards.
const lathe = (points: [number, number][]) => points.map(([r, y]) => new Vector2(r, y)).reverse();
const SLEEVE = lathe([[0.001, 0.5], [0.3, 0.44], [0.52, 0.2], [0.58, -0.15], [0.54, -1], [0.5, -2], [0.46, -2.9], [0.45, -3.35], [0.36, -3.7], [0.001, -3.78]]);
const CUFF = lathe([[0.43, 0.2], [0.47, -0.1], [0.44, -0.6], [0.5, -0.66], [0.52, -0.8], [0.49, -1.0], [0.5, -1.12], [0.44, -1.2], [0.3, -1.18]]);
const FOREARM = lathe([[0.36, -0.2], [0.38, -0.8], [0.355, -1.5], [0.27, -2.2], [0.21, -2.7], [0.17, -2.95], [0.001, -3]]);
const COLLAR = [[0.8, 0], [0.72, 0.12], [0.66, 0.5], [0.62, 0.53], [0.6, 0.48], [0.62, 0.05]].map(([r, y]) => new Vector2(r, y));

/** Skin the head was painted with. Other tones are this one, tinted. */
const BASE_SKIN = '#a9714e';
const EYE = 0.215;
/** Skin lets a little light through. This stands in for that, and for a fill light, at no cost. */
const GLOW = 0.13;
const tint = (skin: string) => {
  const [to, from] = [new Color(skin), new Color(BASE_SKIN)];
  return new Color(to.r / from.r, to.g / from.g, to.b / from.b);
};

const v = {
  wrist: new Vector3(), axis: new Vector3(), pole: new Vector3(), elbow: new Vector3(), dir: new Vector3(),
  palm: new Vector3(), side: new Vector3(), basis: new Matrix4(), q: new Quaternion(),
};
interface Reach {
  side: Side;
  palm: 'in' | 'down';
  grip: boolean;
  /** Turn of the wrist, in radians, so the hand tips along with what it pours. */
  roll?: number;
  /** Fingers up and palm out, to wave. */
  wave?: boolean;
  /** Which way the body faces, when it is not straight at the camera. */
  facing?: Quaternion;
  /** 0 to 1: how far the wrist turns this frame. */
  ease: number;
}

/** Bend an arm so its hand lands on `hand`, both in world space. Moves `hand` if it is out of reach. */
export function moveArm(arm: Group | null, shoulder: Vector3, hand: Vector3, { side, palm, grip, roll = 0, wave, facing, ease }: Reach): void {
  const s = side === 'right' ? -1 : 1;
  hand.sub(shoulder).clampLength(1.5, UPPER + FORE + PALM - 0.15).add(shoulder);
  if (!arm) return;
  const [upper, lower, wrist] = arm.children as [Group, Group, Group];

  // The hand levels out at the wrist, and the forearm reaches for the wrist.
  v.dir.copy(hand).sub(shoulder).setY(0).normalize().setY(-0.42).normalize();
  if (wave) v.dir.set(s * 0.12, 1, 0.1).normalize();
  v.wrist.copy(hand).addScaledVector(v.dir, -PALM);
  const dist = Math.min(v.wrist.distanceTo(shoulder), UPPER + FORE - 0.02);
  v.axis.copy(v.wrist).sub(shoulder).normalize();
  const along = (UPPER ** 2 - FORE ** 2 + dist ** 2) / (2 * dist);
  const out = Math.sqrt(Math.max(0, UPPER ** 2 - along ** 2));
  v.pole.set(s * 0.7, -0.8, -0.5);
  if (facing) v.pole.applyQuaternion(facing);
  v.pole.addScaledVector(v.axis, -v.pole.dot(v.axis)).normalize();
  v.elbow.copy(shoulder).addScaledVector(v.axis, along).addScaledVector(v.pole, out);
  v.wrist.copy(shoulder).addScaledVector(v.axis, dist);

  // Palm direction, squared up against the direction of the hand.
  v.palm.set(palm === 'in' ? -s : -s * 0.25, palm === 'in' ? -0.15 : -1, 0.1);
  if (roll) v.palm.set(Math.cos(roll) * -s, -Math.sin(roll) - 0.15 * Math.cos(roll), 0.1);
  if (wave) v.palm.set(0, 0, 1);
  if (facing) v.palm.applyQuaternion(facing);
  v.palm.addScaledVector(v.dir, -v.palm.dot(v.dir)).normalize().multiplyScalar(-s);
  const y = v.pole.copy(v.dir).negate();
  v.side.crossVectors(v.palm, y);
  v.q.setFromRotationMatrix(v.basis.makeBasis(v.palm, y, v.side));
  wrist.quaternion.slerp(v.q, ease);
  wrist.position.copy(v.wrist);
  wrist.children[0]!.visible = grip;
  wrist.children[1]!.visible = !grip;

  upper.position.copy(shoulder);
  upper.quaternion.setFromUnitVectors(DOWN, v.dir.copy(v.elbow).sub(shoulder).normalize());
  lower.position.copy(v.elbow);
  lower.quaternion.setFromUnitVectors(DOWN, v.dir.copy(v.wrist).sub(v.elbow).normalize());
}

/** The left hand is the right one mirrored. */
const handScale = (g: BufferGeometry | undefined, side: Side): Vec => {
  const size: number = g?.userData.scale ?? 1;
  return [side === 'right' ? size : -size, size, size];
};
const Cloth = ({ colour, inside }: { colour: string; inside?: boolean }) => <meshStandardMaterial color={colour} roughness={0.92} side={inside ? 2 : 0} />;
export const Skin = ({ colour = BASE_SKIN }: { colour?: string }) => <meshPhysicalMaterial color={colour} emissive={colour} emissiveIntensity={GLOW} roughness={0.58} sheen={0.3} sheenColor="#ff9a70" sheenRoughness={0.5} />;

export function Arm({ group, side, figure, shirt, skin }: { group: RefObject<Group | null>; side: Side; figure: Figure | null; shirt: string; skin?: string }) {
  return (
    <group ref={group}>
      <group><mesh castShadow receiveShadow><latheGeometry args={[SLEEVE, 28]} /><Cloth colour={shirt} /></mesh></group>
      <group>
        <mesh castShadow receiveShadow><latheGeometry args={[CUFF, 28]} /><Cloth colour={shirt} inside /></mesh>
        <mesh castShadow><latheGeometry args={[FOREARM, 24]} /><Skin colour={skin} /></mesh>
      </group>
      <group>
        <mesh geometry={figure?.grip} scale={handScale(figure?.grip, side)} castShadow><Skin colour={skin} /></mesh>
        <mesh geometry={figure?.open} scale={handScale(figure?.open, side)} castShadow><Skin colour={skin} /></mesh>
      </group>
    </group>
  );
}

export function Torso({ figure, shirt, skin }: { figure: Figure; shirt: string; skin?: string }) {
  return (
    <>
      <mesh geometry={figure.shirt} scale={figure.shirt.userData.scale} castShadow receiveShadow><Cloth colour={shirt} /></mesh>
      <mesh geometry={figure.neck} scale={figure.neck.userData.scale} receiveShadow><Skin colour={skin} /></mesh>
      <mesh position={[0, 6.12, -0.4]} rotation-x={0.16} castShadow receiveShadow><latheGeometry args={[COLLAR, 40]} /><Cloth colour={shirt} inside /></mesh>
    </>
  );
}

/** Set `value` to 1 for a smile and -1 for a frown. */
export type Mood = { value: number };

interface HeadProps {
  figure: Figure;
  eyes: RefObject<Group | null>;
  style?: 'hair' | 'hairShort' | 'hairLong';
  skin?: string;
  hair?: string;
  iris?: string;
  /** Gold hoops. */
  earrings?: boolean;
  mood?: Mood;
}
export function Head({ figure, eyes, style = 'hair', skin = BASE_SKIN, hair = '#1b1310', iris = '#4a2a18', earrings, mood }: HeadProps) {
  const colour = useMemo(() => tint(skin), [skin]);
  const lid = useMemo(() => new Color(skin).multiplyScalar(0.88), [skin]);
  const limit = (figure.head.userData.scale as number).toFixed(4);
  return (
    <group position={[0, 1.05, 0.35]}>
      {/* Casts no shadow itself (the hair does), or a smile would fall into the shadow of the resting face. */}
      <mesh geometry={figure.head} scale={figure.head.userData.scale} receiveShadow>
        <meshPhysicalMaterial
          vertexColors
          color={colour}
          emissive={skin}
          emissiveIntensity={GLOW}
          roughness={0.56}
          sheen={0.3}
          sheenColor="#ff9a70"
          sheenRoughness={0.5}
          onBeforeCompile={(shader) => {
            // The corners of the mouth, the cheeks and the brows move with the mood.
            shader.uniforms.uMood = mood ?? { value: 0 };
            shader.vertexShader = `uniform float uMood;\n${shader.vertexShader}`.replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>
              vec3 face = position * ${limit};
              vec3 near = vec3(abs(face.x), face.yz);
              vec3 corner = (near - vec3(0.25, -0.55, 0.87)) / vec3(0.12, 0.1, 0.2);
              vec3 cheek = (near - vec3(0.42, -0.3, 0.8)) / vec3(0.2, 0.16, 0.25);
              vec3 brow = (near - vec3(0.24, 0.37, 0.92)) / vec3(0.16, 0.1, 0.25);
              transformed.y += uMood * (0.095 * exp(-dot(corner, corner)) + 0.05 * max(uMood, 0.0) * exp(-dot(cheek, cheek)) + 0.05 * exp(-dot(brow, brow))) / ${limit};
              transformed.x += sign(face.x) * max(uMood, 0.0) * 0.06 * exp(-dot(corner, corner)) / ${limit};`,
            );
          }}
        />
      </mesh>
      <mesh geometry={figure[style]} scale={figure[style].userData.scale} castShadow><meshStandardMaterial color={hair} roughness={0.55} /></mesh>
      {earrings && [-0.99, 0.99].map((x) => (
        <mesh key={x} position={[x, -0.36, -0.06]} rotation-y={Math.PI / 2} castShadow><torusGeometry args={[0.13, 0.022, 10, 28]} /><meshStandardMaterial color="#e0b45c" metalness={1} roughness={0.22} /></mesh>
      ))}
      <group ref={eyes}>
        {[-0.36, 0.36].map((x) => (
          <group key={x} position={[x, 0.06, 0.7]}>
            <group>
              <mesh><sphereGeometry args={[EYE, 32, 24]} /><meshStandardMaterial color="#f3ece4" roughness={0.35} /></mesh>
              {/* Iris and pupil are caps that sit just proud of the eyeball. */}
              <mesh rotation-x={Math.PI / 2}><sphereGeometry args={[EYE + 0.003, 32, 8, 0, Math.PI * 2, 0, 0.6]} /><meshStandardMaterial color={iris} roughness={0.15} /></mesh>
              <mesh rotation-x={Math.PI / 2}><sphereGeometry args={[EYE + 0.006, 24, 6, 0, Math.PI * 2, 0, 0.3]} /><meshStandardMaterial color="#0d0807" roughness={0.1} /></mesh>
              <mesh position={[0.045, 0.06, EYE - 0.012]}><sphereGeometry args={[0.02, 12, 8]} /><meshBasicMaterial color="#fff" /></mesh>
            </group>
            {/* Upper lid: a half shell that swings down over the eye, with lashes on its edge. */}
            <group>
              <mesh><sphereGeometry args={[EYE + 0.018, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color={lid} roughness={0.6} side={2} /></mesh>
              <mesh rotation-x={Math.PI / 2}><torusGeometry args={[EYE + 0.022, 0.02, 8, 36, Math.PI]} /><meshStandardMaterial color="#140c09" roughness={0.8} /></mesh>
            </group>
            <mesh rotation-x={Math.PI + 0.62}><sphereGeometry args={[EYE + 0.014, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color={lid} roughness={0.6} side={2} /></mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

/** Blinks every few seconds. Call once a frame; returns the angle for both lids. */
export function blink(m: { clock: number; lid: number; nextBlink: number }, gaze: number, calm: boolean, dt: number): number {
  m.nextBlink -= dt;
  if (m.nextBlink < -0.13) m.nextBlink = 2.2 + ((m.clock * 7.3) % 3);
  return (m.lid = damp(m.lid, m.nextBlink < 0 && !calm ? 0.95 : -0.42 + gaze * 1.3, 28, dt));
}
export function aimEyes(eyes: Group | null, gaze: number, lid: number): void {
  eyes?.children.forEach((eye) => {
    eye.children[0]!.rotation.x = gaze;
    eye.children[1]!.rotation.x = lid;
  });
}
