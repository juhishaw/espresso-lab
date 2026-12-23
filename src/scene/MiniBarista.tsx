/**
 * The hero: a tiny barista at a full-size bar. act.ts decides what he does and Folk.tsx walks
 * him through it. He also drives `hands`, which every tool, pot and pour in the scene follows.
 */
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { Vector3, type Group } from 'three';
import { DRINKS } from '../model/drinks';
import { stage } from '../store/director';
import { liveMilk } from '../store/milkRunner';
import { useOrder } from '../store/useOrder';
import { useColour, useShop } from '../store/useShop';
import { act, FAR, type Act } from './act';
import { Cloth, Folk, SIDES, useFolk, type Look } from './Folk';
import { bubble, guest } from './guestSpot';
import { clamp, damp } from './layout';
import { hands, poseFor, sample } from './poses';
import { woodTexture } from './textures';
import { GLASS } from './vessels';

const HAIR = '#2b1710';
const top = new Vector3();

/** `script` replaces the game's own directions, for the film at the start. */
export function MiniBarista({ calm, script }: { calm: boolean; script?: (clock: number) => Act }) {
  const { rig, m, drive } = useFolk();
  const cap = useRef<Group>(null);
  const fan = useRef<Group>(null);
  const crates = useRef<Group>(null);
  const style = useShop((s) => s.using.hair);
  const apron = useColour('overalls');
  const look: Look = {
    skin: '#d39b72', hair: HAIR, style: style === 'bun' || style === 'curls' ? style : 'short', shirt: '#f3e8d5', trousers: '#40597a', apron, hat: true,
    // It came with the short back and sides.
    moustache: style === 'short',
  };

  useFrame(({ camera, size }, delta) => {
    const dt = Math.min(delta, 0.05);
    if (!script) steerTools(m.clock, calm, dt);
    const a = script ? script(m.clock) : act(m.clock, calm);
    if (!a.look && !script && stage.action === 'idle' && guest.here && useOrder.getState().station === 'drink') a.look = [guest.x, 2.5, guest.z];
    drive(a, delta, calm, FAR);

    const lift = damp(cap.current?.userData.lift ?? 0, a.cap ?? 0, calm ? 1e3 : 9, dt);
    if (cap.current) {
      cap.current.userData.lift = lift;
      cap.current.position.set(-0.06 * lift, 0.24 * lift, 0.06 * lift);
      cap.current.rotation.z = lift * 0.3;
    }
    if (fan.current) fan.current.visible = !!a.fan;

    // Crates to stand on, as many as it takes.
    if (crates.current) {
      const up = m.at.y;
      const count = Math.ceil(up / 0.95);
      crates.current.visible = !!a.ladder && up > 0.2;
      crates.current.position.set(m.at.x, 0, m.at.z);
      crates.current.children.forEach((c, i) => {
        c.visible = i < count;
        c.scale.set(1, up / Math.max(count, 1), 1);
        c.position.y = (up / Math.max(count, 1)) * (i + 0.5);
        c.rotation.y = m.yaw * 0.4 + (i % 2 ? 0.16 : -0.08);
      });
    }
    placeBubble(top.set(m.at.x, m.at.y + 3.2, m.at.z), camera, size);
  });

  return (
    <group>
      <Folk
        rig={rig}
        look={look}
        onHead={<><group ref={cap}><Cap /></group><Glasses /><Hoops /></>}
        onChest={<Extra />}
        inHand={
          <group ref={fan} visible={false} position={[0, -0.1, 0]} rotation-x={Math.PI}>
            <mesh position-y={0.42} scale={[0.27, 0.3, 0.02]} castShadow><sphereGeometry args={[1, 28, 18]} /><meshStandardMaterial color="#d9a35c" roughness={0.8} /></mesh>
            <mesh position-y={0.1}><cylinderGeometry args={[0.022, 0.022, 0.3, 10]} /><meshStandardMaterial color="#6f4526" roughness={0.7} /></mesh>
          </group>
        }
      />
      <group ref={crates} visible={false}>{[0, 1, 2, 3].map((i) => <Crate key={i} />)}</group>
    </group>
  );
}

let grain: ReturnType<typeof woodTexture> | undefined;
/** A slatted wooden box, one unit tall around its middle. */
export function Crate() {
  grain ??= woodTexture();
  const wood = <meshStandardMaterial map={grain} color="#a06a3e" roughness={0.8} />;
  return (
    <group>
      {[-0.3, 0, 0.3].map((y) => <mesh key={y} position-y={y} castShadow receiveShadow><boxGeometry args={[1.3, 0.27, 0.85]} />{wood}</mesh>)}
      <mesh><boxGeometry args={[1.22, 0.94, 0.77]} /><meshStandardMaterial color="#4a2c18" roughness={0.95} /></mesh>
      {[-1, 1].map((s) => [-1, 1].map((q) => <mesh key={`${s}${q}`} position={[s * 0.58, 0, q * 0.435]} castShadow><boxGeometry args={[0.13, 0.96, 0.04]} />{wood}</mesh>))}
      <mesh position-y={0.47} receiveShadow><boxGeometry args={[1.3, 0.06, 0.85]} />{wood}</mesh>
    </group>
  );
}

/** The tools follow these hand targets. They come from poses.ts, as they did for the life-size barista. */
function steerTools(clock: number, calm: boolean, dt: number) {
  const { action, time } = stage;
  const pose = poseFor(action, GLASS[DRINKS[useOrder.getState().drink].vessel].height, stage.target);
  const now = sample(pose.frames, time);
  const [bob, circle, speed] = calm ? [0, 0, 0] : (pose.busy ?? [0, 0, 0]);
  const settled = clamp((time - 0.4) * 4, 0, 1);
  const jug = action === 'steam' && liveMilk.wand === 'swirl' ? 0.22 : 0;
  const shaking = action === 'shake';
  for (const side of SIDES) {
    const to = now[side];
    const h = hands[side];
    const moves = side === 'right' || shaking ? settled : 0;
    const rate = calm || Math.abs(to[0] - h[0]) > FAR ? 1e3 : shaking ? 40 : 14;
    h[0] = damp(h[0], to[0] + moves * circle * Math.cos(clock * speed), rate, dt);
    h[1] = damp(h[1], to[1] + jug + moves * bob * Math.sin(clock * speed), rate, dt);
    h[2] = damp(h[2], to[2] + moves * circle * Math.sin(clock * speed), rate, dt);
  }
  hands.tilt = damp(hands.tilt, now.tilt, calm ? 1e3 : 14, dt);
}

/** Beside his cap, on whichever side has room, and always inside the picture. */
function placeBubble(at: Vector3, camera: Parameters<Vector3['project']>[0], size: { width: number; height: number }) {
  const { el } = bubble;
  if (!el) return;
  at.project(camera);
  const [x, y] = [(at.x * 0.5 + 0.5) * size.width, (0.5 - at.y * 0.5) * size.height];
  const [w, h] = [el.offsetWidth, el.offsetHeight];
  const flip = x + 18 + w > size.width - 10;
  const left = clamp(flip ? x - 18 - w : x + 18, 10, Math.max(10, size.width - w - 10));
  const up = clamp(y - h, 10, Math.max(10, size.height - h - 10));
  el.style.transform = `translate(${Math.round(left)}px, ${Math.round(up)}px)`;
  el.style.borderRadius = flip ? '1.1rem 1.1rem 0.2rem 1.1rem' : '';
  el.style.opacity = at.z < 1 ? '1' : '0';
}

function Extra() {
  const extra = useShop((s) => s.using.extra);
  const accent = useColour('extra');
  if (extra === 'bow')
    return (
      <group position={[0, 0.82, 0.24]}>
        {[-1, 1].map((s) => <mesh key={s} position-x={s * 0.075} rotation-z={(s * Math.PI) / 2} castShadow><coneGeometry args={[0.06, 0.13, 18]} /><Cloth colour={accent} /></mesh>)}
        <mesh><sphereGeometry args={[0.034, 14, 10]} /><Cloth colour={accent} /></mesh>
      </group>
    );
  if (extra === 'scarf')
    return (
      <group>
        <mesh position-y={0.89} rotation-x={Math.PI / 2 - 0.12} scale={[1, 0.95, 1.3]} castShadow><torusGeometry args={[0.2, 0.062, 14, 32]} /><Cloth colour={accent} /></mesh>
        <mesh position={[0.12, 0.66, 0.335]} rotation={[-0.08, 0, 0.1]} castShadow><boxGeometry args={[0.13, 0.4, 0.035]} /><Cloth colour={accent} /></mesh>
      </group>
    );
  return null;
}

function Cap() {
  const kind = useShop((s) => s.using.cap);
  const colour = useColour('cap');
  if (kind === 'beret')
    return (
      <group position={[0.05, 0.31, -0.03]} rotation={[-0.14, 0, -0.2]}>
        <mesh scale={[0.47, 0.13, 0.46]} castShadow><sphereGeometry args={[1, 36, 24]} /><Cloth colour={colour} /></mesh>
        <mesh position-y={0.14} castShadow><capsuleGeometry args={[0.018, 0.05, 6, 10]} /><Cloth colour={colour} /></mesh>
      </group>
    );
  return (
    <group position={[0, 0.235, 0]} rotation-x={0.05}>
      {/* The band, the full top pulled forward over it, and a short stiff peak. */}
      <mesh scale={[1, 1, 1.03]} castShadow><cylinderGeometry args={[0.4, 0.375, 0.13, 40, 1, true]} /><Cloth colour={colour} inside /></mesh>
      <mesh position={[0, 0.085, 0.015]} rotation-x={0.13} scale={[0.455, 0.155, 0.49]} castShadow><sphereGeometry args={[1, 44, 28]} /><Cloth colour={colour} /></mesh>
      <mesh position={[0, 0.0, 0.4]} rotation-x={0.3} scale={[0.3, 0.035, 0.21]} castShadow><sphereGeometry args={[1, 34, 16]} /><Cloth colour={colour} /></mesh>
      <mesh position={[0, 0.235, 0]}><sphereGeometry args={[0.03, 14, 10]} /><Cloth colour={colour} /></mesh>
    </group>
  );
}

function Glasses() {
  const on = useShop((s) => s.using.face === 'glasses');
  const gold = <meshStandardMaterial color="#c79a55" metalness={0.9} roughness={0.3} />;
  if (!on) return null;
  return (
    <group position={[0, 0.03, 0.385]}>
      {[-1, 1].map((s) => <mesh key={s} position-x={s * 0.135} rotation-y={s * 0.2}><torusGeometry args={[0.09, 0.011, 10, 36]} />{gold}</mesh>)}
      <mesh rotation-z={Math.PI / 2}><cylinderGeometry args={[0.01, 0.01, 0.09, 10]} />{gold}</mesh>
    </group>
  );
}

function Hoops() {
  const on = useShop((s) => s.using.extra === 'hoops');
  return on && [-1, 1].map((s) => <mesh key={s} position={[s * 0.375, -0.15, 0]} rotation-y={Math.PI / 2} castShadow><torusGeometry args={[0.05, 0.012, 10, 28]} /><meshStandardMaterial color="#d9a441" metalness={0.9} roughness={0.25} /></mesh>);
}
