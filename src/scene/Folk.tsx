/**
 * The little people: the barista and every customer are built from the same parts and move the
 * same way. `useFolk` gives you a body and a `drive` function. Tell it once a frame where the
 * feet, hands and feelings should be, and it walks there with real steps, knees and elbows.
 */
import { createRef, useMemo, type RefObject } from 'react';
import { CatmullRomCurve3, LatheGeometry, Quaternion, SphereGeometry, TubeGeometry, Vector2, Vector3, type BufferGeometry, type Group, type Mesh } from 'three';
import type { Act, Mood } from './act';
import { clamp, damp, smoothstep } from './layout';
import { fabricTexture } from './textures';

export const SIDES = ['right', 'left'] as const;
/** Joints, from the ground up. The whole figure is a little over 3 units tall. */
const HIP = { x: 0.19, y: 1.28 };
const ANKLE = 0.16;
const LEG = 0.575;
const SHOULDER = { x: 0.42, y: 2.0 };
const UPPER = 0.52;
const FORE = 0.5;
const NECK = 2.52;
/** Arms may stretch this much before the feet have to move instead. */
const STRETCH = 1.18;
const TOP_SPEED = 8;
const DOWN = new Vector3(0, -1, 0);

export interface Look {
  skin: string;
  hair: string;
  style: 'short' | 'long' | 'wavy' | 'bun' | 'curls';
  shirt: string;
  trousers: string;
  shoes?: string;
  /** Colour of the apron, if they wear one. */
  apron?: string;
  /** A long tunic over the trousers. */
  kurta?: boolean;
  moustache?: boolean;
  /** Under a hat the hair lies flat. */
  hat?: boolean;
}

function newRig() {
  const pair = () => ({ right: createRef<Group>(), left: createRef<Group>() });
  return {
    root: createRef<Group>(), torso: createRef<Group>(), head: createRef<Group>(), skirt: createRef<Group>(), eyes: createRef<Group>(), face: createRef<Group>(), brows: createRef<Group>(),
    thigh: pair(), shin: pair(), shoe: pair(), upper: pair(), fore: pair(), hand: pair(), thumb: createRef<Mesh>(),
  };
}
export type Rig = ReturnType<typeof newRig>;

const tmp = { axis: new Vector3(), dir: new Vector3(), mid: new Vector3(), shoulder: new Vector3(), want: new Vector3(), push: new Vector3(), pole: new Vector3(), foot: new Vector3(), hip: new Vector3(), q: new Quaternion() };

/** Where the elbow or knee goes. Returns how much both bones have to stretch to make it. */
function joint(from: Vector3, to: Vector3, a: number, b: number, pole: Vector3, out: Vector3): number {
  const far = from.distanceTo(to);
  const long = Math.max(1, far / (a + b - 0.004));
  const [la, lb] = [a * long, b * long];
  const reach = Math.max(far, 0.05);
  tmp.axis.subVectors(to, from).normalize();
  const along = (la * la - lb * lb + reach * reach) / (2 * reach);
  pole.addScaledVector(tmp.axis, -pole.dot(tmp.axis)).normalize();
  out.copy(from).addScaledVector(tmp.axis, along).addScaledVector(pole, Math.sqrt(Math.max(0, la * la - along * along)));
  return long;
}
function aim(bone: Group | null, from: Vector3, to: Vector3, long = 1) {
  if (!bone) return;
  bone.position.copy(from);
  bone.quaternion.setFromUnitVectors(DOWN, tmp.dir.subVectors(to, from).normalize());
  bone.scale.y = long;
}
/** A damped spring in small fixed steps, so a slow frame can never make it explode. */
function spring(at: Vector3, speed: Vector3, goal: Vector3, stiff: number, drag: number, dt: number, top = Infinity) {
  for (let left = dt; left > 0; left -= 1 / 120) {
    const h = Math.min(left, 1 / 120);
    speed.x += ((goal.x - at.x) * stiff - speed.x * drag) * h;
    speed.y += ((goal.y - at.y) * stiff - speed.y * drag) * h;
    speed.z += ((goal.z - at.z) * stiff - speed.z * drag) * h;
    speed.clampLength(0, top);
    at.addScaledVector(speed, h);
  }
}

export function useFolk() {
  return useMemo(() => {
    const rig = newRig();
    const m = {
      at: new Vector3(), speed: new Vector3(), goal: new Vector3(), last: new Vector3(), yaw: 0, roll: 0, pitch: 0, crouch: 0, headYaw: 0, headPitch: 0,
      stride: 0, walking: 0, clock: Math.random() * 5, nextBlink: 7, started: false,
      hand: { right: new Vector3(), left: new Vector3() }, pace: { right: new Vector3(), left: new Vector3() },
    };

    /** `far` is the distance beyond which they are simply there, as after a cut in a film. */
    function drive(a: Act, delta: number, calm: boolean, far: number) {
      const { root, torso, head } = rig;
      if (!root.current || !torso.current || !head.current) return;
      const dt = Math.min(delta, 0.05);
      m.clock += dt;
      const t = calm ? 0 : m.clock;
      m.goal.fromArray(a.feet);

      // If a hand cannot reach its work, the feet step closer. Nobody has arms like that.
      if (!a.own) {
        tmp.push.set(0, 0, 0);
        SIDES.forEach((side, i) => {
          const s = i ? 1 : -1;
          tmp.shoulder.set(m.goal.x + s * SHOULDER.x * Math.cos(a.yaw), m.goal.y + SHOULDER.y, m.goal.z - s * SHOULDER.x * Math.sin(a.yaw));
          tmp.want.fromArray(a[side]).sub(tmp.shoulder);
          const over = tmp.want.length() - (UPPER + FORE);
          if (over > 0) tmp.push.addScaledVector(tmp.want.normalize(), over * 0.7);
        });
        m.goal.x += tmp.push.x;
        m.goal.z += tmp.push.z;
        if (a.ladder) m.goal.y = Math.max(0, m.goal.y + tmp.push.y);
      }

      const jump = calm || !m.started || Math.abs(m.goal.x - m.at.x) > far;
      m.started = true;
      m.last.copy(m.at);
      if (jump) {
        m.at.copy(m.goal);
        m.speed.set(0, 0, 0);
      } else if (a.facing) spring(m.at, m.speed, m.goal, 220, 28, dt, TOP_SPEED);
      else spring(m.at, m.speed, m.goal, 34, 11.5, dt, TOP_SPEED);
      m.at.y = Math.max(0, m.at.y);
      const moved = jump ? 0 : Math.hypot(m.at.x - m.last.x, m.at.z - m.last.z);
      const pace = moved / Math.max(dt, 1e-3);
      m.walking = jump ? 0 : damp(m.walking, smoothstep(0.25, 1.4, pace), 14, dt);

      const heading = Math.atan2(m.at.x - m.last.x, m.at.z - m.last.z + 1e-5);
      // Walks facing the way they go, unless they are pushing or only shuffling. Turns the short way round.
      const wanted = a.facing || m.walking < 0.35 ? a.yaw : heading;
      const turn = Math.atan2(Math.sin(wanted - m.yaw), Math.cos(wanted - m.yaw));
      m.yaw += turn * (jump ? 1 : 1 - Math.exp(-8 * dt));
      m.roll = damp(m.roll, a.roll ?? 0, calm ? 1e3 : 9, dt);
      m.pitch = damp(m.pitch, (a.pitch ?? 0) + 0.07 * m.walking, calm ? 1e3 : 9, dt);
      m.crouch = damp(m.crouch, a.crouch ?? 0, calm ? 1e3 : 8, dt);

      // Half a stride. While a foot is down it moves back exactly as fast as the body moves on, so it never slides.
      const half = clamp(0.16 + pace * 0.075, 0.2, 0.52);
      m.stride = (m.stride + (moved * Math.PI) / (2 * half)) % (Math.PI * 2);
      const w = m.walking;
      const dip = Math.cos(m.stride * 2) * 0.03 * w - 0.05 * w;
      const breath = calm ? 0 : Math.sin(t * 1.7) * 0.008;
      const hips = HIP.y - m.crouch + dip;

      root.current.position.copy(m.at);
      root.current.rotation.set(0, m.yaw, 0);
      torso.current.position.set(Math.sin(m.stride) * 0.025 * w, hips - HIP.y, 0);
      torso.current.children[0]!.rotation.set(m.pitch, -Math.cos(m.stride) * 0.1 * w, m.roll, 'YXZ');
      torso.current.children[0]!.scale.set(1, 1 + breath, 1 + breath * 2);

      let front = 0;
      SIDES.forEach((side, i) => {
        const s = i ? 1 : -1;
        const step = (m.stride + i * Math.PI) % (Math.PI * 2);
        const swing = step > Math.PI ? (step - Math.PI) / Math.PI : 0;
        const z = swing ? -half + 2 * half * smoothstep(0, 1, swing) : half * (1 - (2 * step) / Math.PI);
        // A braced stance for pushing: one foot forward, one back.
        const brace = (1 - w) * m.crouch * (i ? 1.5 : -1.9);
        const lift = Math.sin(swing * Math.PI) * 0.24 * w;
        tmp.hip.set(s * HIP.x, hips, 0);
        tmp.foot.set(s * (HIP.x + 0.03 * (1 - w)), ANKLE + lift, z * w + brace);
        joint(tmp.hip, tmp.foot, LEG, LEG, tmp.pole.set(s * 0.12, 0, 1), tmp.mid);
        aim(rig.thigh[side].current, tmp.hip, tmp.mid);
        aim(rig.shin[side].current, tmp.mid, tmp.foot);
        const shoe = rig.shoe[side].current;
        shoe?.position.copy(tmp.foot);
        shoe?.rotation.set(swing ? 0.5 * Math.sin(swing * Math.PI * 2) * w : 0, s * 0.16, 0);
        front = Math.max(front, tmp.mid.z);
      });
      rig.skirt.current?.position.set(0, hips - HIP.y, 0);
      rig.skirt.current?.rotation.set(-Math.max(0, front - 0.1) * 0.62, 0, 0);

      // The head: what they are looking at, within what a neck allows.
      const [lx, ly, lz] = a.look ?? [0, 0, 0];
      const across = Math.atan2(lx - m.at.x, lz - m.at.z) - m.yaw;
      const toYaw = a.look ? clamp(Math.atan2(Math.sin(across), Math.cos(across)), -1, 1) : Math.sin(t * 0.6) * 0.1;
      const toPitch = a.look ? clamp(-Math.atan2(ly - m.at.y - NECK, Math.hypot(lx - m.at.x, lz - m.at.z)) - m.pitch * 0.6, -0.45, 0.5) : (a.nod ?? 0) - m.pitch * 0.5;
      m.headYaw = damp(m.headYaw, toYaw * (1 - 0.6 * w), calm ? 1e3 : 5.5, dt);
      m.headPitch = damp(m.headPitch, toPitch, calm ? 1e3 : 7, dt);
      head.current.rotation.set(m.headPitch, m.headYaw + (a.shake ?? 0), Math.sin(t * 0.9) * 0.015, 'YXZ');

      if (m.clock > m.nextBlink + 0.13) m.nextBlink = m.clock + 2 + ((m.clock * 7.3) % 3);
      const shut = (m.clock > m.nextBlink && !calm) || a.mood === 'ouch';
      rig.eyes.current?.children.forEach((e) => e.scale.setY(shut ? 0.1 : a.mood === 'happy' ? 0.86 : 1));
      rig.face.current?.children.forEach((c) => (c.visible = c.name === a.mood));
      rig.brows.current?.children.forEach((b, i) => {
        const s = i ? 1 : -1;
        b.rotation.z = a.mood === 'worry' ? -s * 0.42 : a.mood === 'ouch' ? s * 0.32 : -s * 0.1;
        b.position.y = 0.15 + (a.mood === 'happy' || a.mood === 'worry' ? 0.025 : 0);
      });

      root.current.updateMatrixWorld();
      const body = torso.current.children[0]!.matrixWorld;
      SIDES.forEach((side, i) => {
        const s = i ? 1 : -1;
        tmp.shoulder.set(s * SHOULDER.x, SHOULDER.y - HIP.y, 0).applyMatrix4(body);
        tmp.want.fromArray(a[side]);
        if (a.own) {
          // Arms swing against the legs.
          if (w > 0.05) tmp.want.lerp(tmp.mid.set(s * 0.5, 1.12 + Math.abs(Math.cos(m.stride)) * 0.06, 0.08 - s * Math.cos(m.stride) * 0.42), w);
          tmp.want.y -= HIP.y;
          tmp.want.applyMatrix4(body);
        }
        tmp.want.sub(tmp.shoulder).clampLength(0.2, (UPPER + FORE) * STRETCH).add(tmp.shoulder);
        const h = m.hand[side];
        if (jump || h.distanceTo(tmp.want) > 5) {
          h.copy(tmp.want);
          m.pace[side].set(0, 0, 0);
        } else spring(h, m.pace[side], tmp.want, a.own ? 190 : 620, a.own ? 25 : 48, dt);
        // Elbows point down, out and a little back.
        tmp.pole.set(s * 0.55, -0.7, -0.6).applyAxisAngle(tmp.foot.set(0, 1, 0), m.yaw);
        const long = joint(tmp.shoulder, h, UPPER, FORE, tmp.pole, tmp.mid);
        aim(rig.upper[side].current, tmp.shoulder, tmp.mid, long);
        aim(rig.fore[side].current, tmp.mid, h, long);
        const hand = rig.hand[side].current;
        if (hand) {
          hand.position.copy(h);
          hand.quaternion.copy(rig.fore[side].current!.quaternion);
        }
      });
      if (rig.thumb.current) rig.thumb.current.visible = !!a.thumb;
    }
    return { rig, m, drive };
  }, []);
}

// ---------------------------------------------------------------- the parts

const v2 = (points: [number, number][]) => points.map(([x, y]) => new Vector2(x, y));
/** A rounded limb hanging down from its joint. */
const limb = (top: number, middle: number, end: number, length: number) =>
  new LatheGeometry(v2([[0.001, -length - end * 0.7], [end * 0.7, -length - end * 0.45], [end, -length], [middle, -length * 0.5], [top, -length * 0.08], [top * 0.86, top * 0.5], [top * 0.45, top * 0.86], [0.001, top]]), 26);

/** Cheeks, a jaw and a chin, pressed out of a ball. */
function headShape(): SphereGeometry {
  const g = new SphereGeometry(1, 56, 44);
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const jaw = smoothstep(0.15, -0.95, y);
    const front = Math.max(0, z);
    const cheek = Math.exp(-(((y + 0.28) / 0.26) ** 2)) * front * 0.025;
    p.setXYZ(i, x * (0.355 * (1 - 0.2 * jaw) + cheek), y * 0.42, z * (0.37 - 0.03 * jaw) + front * jaw * 0.05);
  }
  g.computeVertexNormals();
  return g;
}

/** Hair is a second skin over the skull, sunk below the face where there is none. */
function hairShape(style: Look['style'], hat: boolean): SphereGeometry {
  const g = new SphereGeometry(1, 96, 60);
  const p = g.attributes.position!;
  const long = style === 'long' ? 2.05 : style === 'wavy' ? 1.35 : 0;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const angle = Math.atan2(x, z);
    // Forehead and face, with sideburns left in front of the ears.
    const line = 0.52 - Math.max(0, Math.abs(x) - 0.55) * 0.5 + 0.06 * Math.sin(x * 5 + 1);
    const face = smoothstep(0.1, 0.3, z) * (1 - smoothstep(line - 0.05, line + 0.06, y)) * (1 - smoothstep(0.86, 0.95, Math.abs(x)) * smoothstep(-0.16, -0.06, y));
    // Cut short round the ear, and lower down the back of the neck.
    const edge = -0.5 + 0.5 * smoothstep(-0.55, 0.02, z);
    const nape = long ? 0 : smoothstep(edge, edge - 0.14, y);
    const strands = 1 + 0.014 * Math.sin(angle * 34 + y * 5) + 0.01 * Math.sin(angle * 13 - y * 9);
    const lift = hat ? 1.05 : 1.1 + 0.06 * Math.max(0, y) + (style === 'short' ? 0.07 * Math.max(0, y) * Math.max(0, z) : 0);
    const r = (lift + (0.86 - lift) * Math.max(face, nape)) * strands;
    let [px, py, pz] = [x * 0.355 * r, y * 0.42 * r, z * 0.37 * r];
    if (long && y < 0.05) {
      // Below the ears it hangs straight down instead of following the skull.
      const down = smoothstep(0.05, -0.3, y);
      const ring = Math.sqrt(Math.max(1e-4, 1 - y * y));
      const round = Math.sqrt(Math.max(0, 1 - Math.max(0, (-y - 0.8) / 0.2) ** 2));
      const wide = (1 + (0.99 * round / ring - 1) * down) * r;
      px = x * 0.375 * wide * (1 + (style === 'wavy' ? 0.06 * Math.sin(y * 16 + angle * 3) : 0.03 * -y));
      py = y * 0.42 * (1 + (long - 1) * down);
      pz = (z < 0 ? z * 0.4 : z * (0.37 - 0.33 * down)) * wide - 0.02 * down;
      if (face > 0.5) pz -= 0.05 * down;
    }
    p.setXYZ(i, px, py, pz);
  }
  g.computeVertexNormals();
  return g;
}

const SHAPES = {
  head: headShape(),
  thigh: limb(0.2, 0.185, 0.165, LEG), shin: limb(0.165, 0.16, 0.135, LEG - 0.1),
  sleeve: limb(0.165, 0.145, 0.125, UPPER), fore: limb(0.098, 0.095, 0.07, FORE - 0.06),
  torso: new LatheGeometry(v2([[0.001, -0.14], [0.26, -0.12], [0.345, 0], [0.335, 0.18], [0.36, 0.4], [0.395, 0.6], [0.36, 0.76], [0.24, 0.86], [0.15, 0.9], [0.001, 0.92]]), 48),
  seat: new LatheGeometry(v2([[0.001, -0.24], [0.2, -0.21], [0.33, -0.08], [0.352, 0.04], [0.338, 0.12]]), 40),
  // Round the front from hip to hip.
  apron: new LatheGeometry(v2([[0.462, -0.68], [0.468, -0.66], [0.455, -0.35], [0.425, -0.05], [0.365, 0.12]]), 44, -1.85, 3.7),
  bib: new LatheGeometry(v2([[0.362, 0.08], [0.356, 0.2], [0.382, 0.42], [0.405, 0.6]]), 28, -0.66, 1.32),
  kurta: new LatheGeometry(v2([[0.505, -0.72], [0.51, -0.7], [0.475, -0.4], [0.425, -0.05], [0.36, 0.12]]), 48),
  collar: new LatheGeometry(v2([[0.235, 0.82], [0.205, 0.93], [0.17, 0.965], [0.155, 0.95], [0.17, 0.84]]), 32),
};
const HAIR = new Map<string, BufferGeometry>();
const hairFor = (style: Look['style'], hat: boolean) => {
  const base = style === 'bun' || style === 'curls' ? 'short' : style;
  const key = `${base}${hat}`;
  if (!HAIR.has(key)) HAIR.set(key, hairShape(base, hat));
  return HAIR.get(key)!;
};
/** Leather straps from the bib, over the shoulders, and crossed on the back. */
const STRAPS = [-1, 1].map((s) => new TubeGeometry(new CatmullRomCurve3([[0.2, 0.58, 0.33], [0.235, 0.74, 0.22], [0.22, 0.86, 0], [0.12, 0.72, -0.27], [-0.04, 0.45, -0.355], [-0.2, 0.12, -0.3]].map(([x, y, z]) => new Vector3(s * x!, y, z))), 40, 0.028, 8));
const MOUSTACHE = [-1, 1].map((s) => new TubeGeometry(new CatmullRomCurve3([[0.0, 0.012, 0.012], [0.05, 0.004, 0.012], [0.1, -0.024, -0.012], [0.135, -0.04, -0.045]].map(([x, y, z]) => new Vector3(s * x!, y, z))), 14, 0.028, 10));

let weave: ReturnType<typeof fabricTexture> | undefined;
export function Cloth({ colour, inside, rough = 0.92 }: { colour: string; inside?: boolean; rough?: number }) {
  weave ??= fabricTexture();
  return <meshPhysicalMaterial color={colour} roughness={rough} bumpMap={weave} bumpScale={0.6} sheen={0.35} sheenRoughness={0.7} sheenColor={colour} side={inside ? 2 : 0} />;
}
const Skin = ({ colour }: { colour: string }) => <meshPhysicalMaterial color={colour} emissive={colour} emissiveIntensity={0.07} roughness={0.5} sheen={0.4} sheenColor="#ff9a70" sheenRoughness={0.5} />;
const Leather = ({ colour = '#4b2c1a' }: { colour?: string }) => <meshPhysicalMaterial color={colour} roughness={0.42} clearcoat={0.35} clearcoatRoughness={0.5} />;

interface FolkProps {
  rig: Rig;
  look: Look;
  /** Worn on the head, on the chest, or held in the right hand. */
  onHead?: React.ReactNode;
  onChest?: React.ReactNode;
  inHand?: React.ReactNode;
}

export function Folk({ rig, look, onHead, onChest, inHand }: FolkProps) {
  const { skin, hair, style, shirt, trousers, shoes = '#4a2a18', apron, kurta, moustache, hat } = look;
  const at = <T,>(r: RefObject<T | null>) => r;
  return (
    <group>
      <group ref={at(rig.root)}>
        {SIDES.map((side) => (
          <group key={side}>
            <group ref={rig.thigh[side]}><mesh geometry={SHAPES.thigh} castShadow receiveShadow><Cloth colour={trousers} /></mesh></group>
            <group ref={rig.shin[side]}>
              <mesh geometry={SHAPES.shin} castShadow receiveShadow><Cloth colour={trousers} /></mesh>
              {/* The turn-up. */}
              <mesh position-y={-LEG + 0.12} castShadow><cylinderGeometry args={[0.158, 0.162, 0.13, 26]} /><Cloth colour={trousers} rough={0.8} /></mesh>
            </group>
            <group ref={rig.shoe[side]}>
              <mesh position={[0, -0.03, 0]} castShadow><sphereGeometry args={[0.125, 22, 16]} /><Leather colour={shoes} /></mesh>
              <mesh position={[0, -0.065, 0.12]} scale={[0.135, 0.095, 0.22]} castShadow><sphereGeometry args={[1, 28, 18]} /><Leather colour={shoes} /></mesh>
              <mesh position={[0, -0.135, 0.085]} scale={[0.145, 0.028, 0.27]}><sphereGeometry args={[1, 26, 12]} /><meshStandardMaterial color="#24140c" roughness={0.9} /></mesh>
            </group>
          </group>
        ))}
        <group ref={rig.skirt}>
          <group position-y={HIP.y} scale={[1, 1, 0.9]}>
            <mesh geometry={SHAPES.seat} castShadow receiveShadow><Cloth colour={kurta ? shirt : trousers} /></mesh>
            {kurta && <mesh geometry={SHAPES.kurta} castShadow receiveShadow><Cloth colour={shirt} inside /></mesh>}
            {apron && <mesh geometry={SHAPES.apron} castShadow receiveShadow><Cloth colour={apron} inside /></mesh>}
          </group>
        </group>
        <group ref={rig.torso}>
          <group position-y={HIP.y}>
            <group scale={[1, 1, 0.84]}>
              <mesh geometry={SHAPES.torso} castShadow receiveShadow><Cloth colour={shirt} /></mesh>
              <mesh geometry={SHAPES.collar} castShadow><Cloth colour={shirt} inside /></mesh>
              {!apron && [0.2, 0.36, 0.52, 0.67].map((y) => <mesh key={y} position={[0, y, 0.345 + y * 0.075 - Math.max(0, y - 0.55) * 0.3]}><sphereGeometry args={[0.02, 12, 8]} /><meshStandardMaterial color="#f3e6d0" roughness={0.4} /></mesh>)}
              {apron && (
                <>
                  <mesh geometry={SHAPES.bib} castShadow receiveShadow><Cloth colour={apron} inside /></mesh>
                  <mesh position-y={0.1} rotation-x={Math.PI / 2}><torusGeometry args={[0.356, 0.018, 8, 48]} /><Leather /></mesh>
                  {STRAPS.map((g, i) => <mesh key={i} geometry={g} castShadow><Leather /></mesh>)}
                  {[-1, 1].map((s) => <mesh key={s} position={[s * 0.2, 0.55, 0.365]}><sphereGeometry args={[0.032, 14, 10]} /><meshStandardMaterial color="#d8a85e" metalness={0.9} roughness={0.3} /></mesh>)}
                </>
              )}
            </group>
            {[-1, 1].map((s) => <mesh key={s} position={[s * (SHOULDER.x - 0.05), SHOULDER.y - HIP.y, 0]} castShadow><sphereGeometry args={[0.172, 24, 18]} /><Cloth colour={shirt} /></mesh>)}
            {onChest}
            <mesh position-y={0.95} castShadow><cylinderGeometry args={[0.125, 0.14, 0.24, 24]} /><Skin colour={skin} /></mesh>
            <group ref={rig.head} position={[0, NECK - HIP.y, 0.03]}>
              <mesh geometry={SHAPES.head} castShadow receiveShadow><Skin colour={skin} /></mesh>
              {[-1, 1].map((s) => (
                <group key={s} position={[s * 0.35, -0.02, -0.01]} rotation-y={s * 0.35}>
                  <mesh scale={[0.045, 0.085, 0.06]} castShadow><sphereGeometry args={[1, 20, 16]} /><Skin colour={skin} /></mesh>
                </group>
              ))}
              <mesh position={[0, -0.05, 0.385]} scale={[0.058, 0.062, 0.066]} castShadow><sphereGeometry args={[1, 22, 18]} /><Skin colour={skin} /></mesh>
              <mesh position={[0, 0.01, 0.36]} rotation-x={-0.25} scale={[0.032, 0.09, 0.035]}><sphereGeometry args={[1, 18, 14]} /><Skin colour={skin} /></mesh>
              <group ref={rig.eyes} position-y={0.04}>
                {[-1, 1].map((s) => (
                  <group key={s} position={[s * 0.133, 0, 0.312]} rotation-y={s * 0.3}>
                    <mesh scale={[0.056, 0.062, 0.035]}><sphereGeometry args={[1, 24, 18]} /><meshStandardMaterial color="#fbf6ee" roughness={0.25} /></mesh>
                    <mesh position={[-s * 0.008, -0.002, 0.018]} scale={[0.036, 0.042, 0.024]}><sphereGeometry args={[1, 22, 16]} /><meshStandardMaterial color="#241107" roughness={0.12} /></mesh>
                    <mesh position={[0.008, 0.017, 0.041]}><sphereGeometry args={[0.009, 10, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
                  </group>
                ))}
              </group>
              <group ref={rig.brows}>
                {[-1, 1].map((s) => <group key={s} position={[s * 0.135, 0.15, 0.335]} rotation-y={s * 0.35}><mesh rotation-z={Math.PI / 2}><capsuleGeometry args={[0.018, 0.085, 6, 12]} /><meshStandardMaterial color={hair} roughness={0.85} /></mesh></group>)}
              </group>
              {moustache && MOUSTACHE.map((g, i) => <mesh key={i} geometry={g} position={[0, -0.125, 0.372]} castShadow><meshStandardMaterial color={hair} roughness={0.8} /></mesh>)}
              <group ref={rig.face} position={[0, -0.2, 0.35]} rotation-x={0.2}><Mouths /></group>
              <mesh geometry={hairFor(style, !!hat)} castShadow><meshPhysicalMaterial color={hair} roughness={0.55} sheen={0.5} sheenColor="#a5714c" sheenRoughness={0.4} /></mesh>
              {style === 'bun' && <mesh position={[0, 0.12, -0.44]} castShadow><sphereGeometry args={[0.15, 24, 18]} /><meshStandardMaterial color={hair} roughness={0.6} /></mesh>}
              {style === 'curls' && Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * Math.PI; return <mesh key={i} position={[Math.cos(a) * 0.36, -0.08 + (i % 3) * 0.09, -0.04 - Math.sin(a) * 0.32]} castShadow><sphereGeometry args={[0.105, 18, 14]} /><meshStandardMaterial color={hair} roughness={0.75} /></mesh>; })}
              {onHead}
            </group>
          </group>
        </group>
      </group>

      {SIDES.map((side) => {
        const s = side === 'right' ? 1 : -1;
        return (
          <group key={side}>
            <group ref={rig.upper[side]}><mesh geometry={SHAPES.sleeve} castShadow receiveShadow><Cloth colour={shirt} /></mesh></group>
            <group ref={rig.fore[side]}>
              {/* Sleeves rolled to just below the elbow. */}
              <mesh position-y={-0.05} castShadow><cylinderGeometry args={[0.132, 0.128, 0.14, 26]} /><Cloth colour={shirt} rough={0.8} /></mesh>
              <mesh geometry={SHAPES.fore} castShadow receiveShadow><Skin colour={skin} /></mesh>
            </group>
            <group ref={rig.hand[side]}>
              <mesh position-y={-0.05} scale={[0.062, 0.095, 0.085]} castShadow><sphereGeometry args={[1, 22, 16]} /><Skin colour={skin} /></mesh>
              {[-0.056, -0.019, 0.019, 0.056].map((z, i) => <mesh key={z} position={[s * 0.02, -0.145 + Math.abs(i - 1.4) * 0.014, z]} rotation-z={s * 0.35} castShadow><capsuleGeometry args={[0.022, 0.07, 6, 12]} /><Skin colour={skin} /></mesh>)}
              <mesh position={[s * 0.03, -0.06, 0.09]} rotation={[-0.7, 0, 0]} castShadow><capsuleGeometry args={[0.024, 0.06, 6, 12]} /><Skin colour={skin} /></mesh>
              {side === 'right' && <mesh ref={rig.thumb} position={[0, 0.0, 0.16]} rotation-x={Math.PI / 2} visible={false} castShadow><capsuleGeometry args={[0.03, 0.12, 6, 14]} /><Skin colour={skin} /></mesh>}
              {side === 'right' && inHand}
            </group>
          </group>
        );
      })}
    </group>
  );
}

function Mouths() {
  const ink = <meshStandardMaterial color="#6b2a1c" roughness={0.6} />;
  const arc = (name: Mood, radius: number, length: number, turn: number, y = 0) => (
    <mesh name={name} position-y={y} rotation-z={turn}><torusGeometry args={[radius, 0.011, 8, 24, length]} />{ink}</mesh>
  );
  return (
    <>
      {arc('calm', 0.09, 1.5, -Math.PI / 2 - 0.75, 0.07)}
      <mesh name="happy" visible={false} rotation-z={Math.PI} position-y={0.012} scale={[1, 0.75, 1]}><circleGeometry args={[0.08, 28, 0, Math.PI]} /><meshStandardMaterial color="#7a2a1c" roughness={0.6} side={2} /></mesh>
      {arc('worry', 0.075, 1.6, Math.PI / 2 - 0.8, -0.09)}
      <mesh name="ouch" visible={false} position-y={-0.015} scale={[0.042, 0.05, 0.015]}><sphereGeometry args={[1, 20, 16]} />{ink}</mesh>
    </>
  );
}
