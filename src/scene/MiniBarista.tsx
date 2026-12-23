/**
 * The hero: a tiny barista at a full-size bar. act.ts decides what he does, and this file springs
 * him there. He also drives `hands`, which every tool, pot and pour in the scene follows.
 */
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { Quaternion, Vector3, type Group, type Mesh } from 'three';
import { DRINKS } from '../model/drinks';
import { stage } from '../store/director';
import { liveMilk } from '../store/milkRunner';
import { useOrder } from '../store/useOrder';
import { useColour, useShop } from '../store/useShop';
import { act, FAR, type Act, type Mood } from './act';
import { bubble, guest } from './guestSpot';
import { Hose, type HoseHandle } from './Hose';
import { clamp, damp } from './Person';
import { hands, poseFor, sample, type Vec } from './poses';
import { GLASS } from './vessels';

const SKIN = '#c98d63';
const SHIRT = '#f4e9d8';
const HAIR = '#2b1710';
const REACH = 2.3;
const SHOULDER = [0.46, 1.42, 0.04] as const;
const SIDES = ['right', 'left'] as const;
type Three = [number, number, number];

/** A damped spring in small fixed steps, so a slow frame can never make it explode. */
function spring(at: Vector3, speed: Vector3, goal: Vector3, stiff: number, drag: number, dt: number) {
  for (let left = dt; left > 0; left -= 1 / 120) {
    const h = Math.min(left, 1 / 120);
    speed.x += ((goal.x - at.x) * stiff - speed.x * drag) * h;
    speed.y += ((goal.y - at.y) * stiff - speed.y * drag) * h;
    speed.z += ((goal.z - at.z) * stiff - speed.z * drag) * h;
    at.addScaledVector(speed, h);
  }
}

export function MiniBarista({ calm }: { calm: boolean }) {
  const root = useRef<Group>(null);
  const torso = useRef<Group>(null);
  const head = useRef<Group>(null);
  const cap = useRef<Group>(null);
  const feet = { right: useRef<Group>(null), left: useRef<Group>(null) };
  const hoses = { right: useRef<HoseHandle>(null), left: useRef<HoseHandle>(null) };
  const mitts = { right: useRef<Group>(null), left: useRef<Group>(null) };
  const thumb = useRef<Mesh>(null);
  const fan = useRef<Group>(null);
  const lids = useRef<Group>(null);
  const face = useRef<Group>(null);
  const brows = useRef<Group>(null);
  const bean = useRef<Mesh>(null);
  const ladder = useRef<Group>(null);

  const m = useMemo(
    () => ({
      at: new Vector3(2.5, 0, 3), speed: new Vector3(), goal: new Vector3(), last: new Vector3(2.5, 0, 3),
      yaw: 0, roll: 0, pitch: 0, headYaw: 0, headPitch: 0, stride: 0, clock: 0, cap: 0, nextBlink: 2, hop: 0, started: false,
      hand: { right: new Vector3(2, 1, 3), left: new Vector3(3, 1, 3) }, pace: { right: new Vector3(), left: new Vector3() },
      shoulder: new Vector3(), want: new Vector3(), bend: new Vector3(), top: new Vector3(),
    }),
    [],
  );

  useFrame(({ camera, size }, delta) => {
    if (!root.current || !torso.current || !head.current) return;
    const dt = Math.min(delta, 0.05);
    m.clock += dt;
    steerTools(m.clock, calm, dt);
    const a: Act = act(m.clock, calm);
    const jump = calm || !m.started || Math.abs(a.feet[0] - m.at.x) > FAR;
    m.started = true;

    // Feet first. On something that moves he goes exactly where it goes.
    m.goal.fromArray(a.feet);
    m.last.copy(m.at);
    if (jump || a.riding) {
      if (jump) m.at.copy(m.goal);
      else m.at.lerp(m.goal, 1 - Math.exp(-22 * dt));
      m.speed.set(0, 0, 0);
    } else spring(m.at, m.speed, m.goal, 46, 12.5, dt);
    m.at.y = Math.max(0, m.at.y);
    const pace = Math.hypot(m.at.x - m.last.x, m.at.z - m.last.z) / Math.max(dt, 1e-3);
    const walking = jump || a.riding || a.dangling ? 0 : clamp(pace / 4, 0, 1);
    m.stride += dt * (6 + pace * 1.4);
    m.hop = damp(m.hop, a.hop ?? 0, calm ? 1e3 : 26, dt);
    const bob = calm ? 0 : Math.sin(m.clock * 2.1) * 0.025;
    root.current.position.set(m.at.x, m.at.y + m.hop + Math.abs(Math.sin(m.stride)) * 0.16 * walking, m.at.z);

    const heading = Math.atan2(m.at.x - m.last.x, m.at.z - m.last.z + 0.02) * 0.8;
    const rate = calm ? 1e3 : 9;
    m.yaw = damp(m.yaw, a.yaw * (1 - walking) + heading * walking, rate, dt);
    m.roll = damp(m.roll, a.roll ?? 0, calm ? 1e3 : 16, dt);
    m.pitch = damp(m.pitch, a.pitch ?? 0, calm ? 1e3 : 14, dt);
    root.current.rotation.set(0, m.yaw, m.roll + Math.sin(m.stride) * 0.05 * walking, 'YXZ');
    torso.current.rotation.x = m.pitch;
    torso.current.scale.set(1 - bob * 0.4, 1 + bob, 1 - bob * 0.4);

    SIDES.forEach((side, i) => {
      const s = i ? 1 : -1;
      const swing = Math.sin(m.stride + (i ? Math.PI : 0));
      const f = feet[side].current;
      if (!f) return;
      f.position.set(s * 0.24, a.dangling ? -0.04 : Math.max(0, swing) * 0.16 * walking, swing * 0.24 * walking);
      f.rotation.x = a.dangling && !calm ? Math.sin(m.clock * 3 + i * 2) * 0.35 : 0;
    });

    // His head: what he is looking at, within what a neck allows.
    const look: Vec | undefined = a.look ?? (stage.action === 'idle' && guest.here && useOrder.getState().station === 'drink' ? [guest.x, 7.6, guest.z] : undefined);
    const headY = m.at.y + 2.1;
    const toYaw = look ? clamp(Math.atan2(look[0] - m.at.x, look[2] - m.at.z) - m.yaw, -0.8, 0.8) : calm ? 0 : Math.sin(m.clock * 0.6) * 0.12;
    const toPitch = look ? clamp(-Math.atan2(look[1] - headY, Math.hypot(look[0] - m.at.x, look[2] - m.at.z)) * 0.7, -0.4, 0.42) : 0;
    m.headYaw = damp(m.headYaw, toYaw, calm ? 1e3 : 7, dt);
    m.headPitch = damp(m.headPitch, toPitch, calm ? 1e3 : 7, dt);
    head.current.rotation.set(m.headPitch, m.headYaw, calm ? 0 : Math.sin(m.clock * 1.05) * 0.025, 'YXZ');

    m.cap = damp(m.cap, a.cap ?? 0, calm ? 1e3 : 12, dt);
    cap.current?.position.set(-0.12 * m.cap, 0.6 * m.cap, 0.1 * m.cap);
    if (cap.current) cap.current.rotation.z = m.cap * 0.35;

    // Blink, and pull the face that goes with the moment.
    if (m.clock > m.nextBlink + 0.13) m.nextBlink = m.clock + 2 + ((m.clock * 7.3) % 3);
    lids.current?.scale.set(1, (m.clock > m.nextBlink && !calm) || a.mood === 'ouch' ? 0.12 : 1, 1);
    face.current?.children.forEach((c) => (c.visible = c.name === a.mood));
    brows.current?.children.forEach((b, i) => {
      const s = i ? 1 : -1;
      b.rotation.z = Math.PI / 2 + (a.mood === 'worry' ? -s * 0.4 : a.mood === 'ouch' ? s * 0.35 : -s * 0.08);
      b.position.y = 0.33 + (a.mood === 'happy' ? 0.05 : 0);
    });

    // Arms: from the shoulder to wherever the hand has to be.
    root.current.updateMatrixWorld();
    SIDES.forEach((side, i) => {
      const s = i ? 1 : -1;
      m.shoulder.set(s * SHOULDER[0], SHOULDER[1], SHOULDER[2]).applyMatrix4(torso.current!.matrixWorld);
      m.want.fromArray(a[side]);
      if (a.own) m.want.applyMatrix4(torso.current!.matrixWorld);
      m.want.sub(m.shoulder).clampLength(0, REACH).add(m.shoulder);
      const h = m.hand[side];
      if (jump || h.distanceTo(m.want) > 6) {
        h.copy(m.want);
        m.pace[side].set(0, 0, 0);
      } else spring(h, m.pace[side], m.want, a.own ? 240 : 700, a.own ? 21 : 48, dt);
      const slack = Math.max(0, 1.5 - m.shoulder.distanceTo(h)) * 0.55;
      m.bend.set(s * slack * Math.cos(m.yaw), -slack * 0.45, -s * slack * Math.sin(m.yaw));
      hoses[side].current?.set(m.shoulder, h, m.bend);
      const mitt = mitts[side].current;
      if (mitt) {
        mitt.position.copy(h);
        mitt.rotation.set(0, m.yaw, 0);
      }
    });
    if (thumb.current) thumb.current.visible = !!a.thumb;
    if (fan.current) fan.current.visible = !!a.fan;

    // Every so often he flips a bean and catches it.
    if (bean.current) {
      const t = (m.clock % 7) / 0.95;
      const on = !!a.toss && !calm && walking < 0.05 && t < 1;
      bean.current.visible = on;
      if (on) {
        bean.current.position.copy(m.hand.right).add(m.want.set(0, 0.24 + 4 * t * (1 - t) * 1.25, 0.05));
        bean.current.rotation.set(t * 12, 0, t * 7);
      }
    }

    // The ladder is as tall as he is high.
    if (ladder.current) {
      const up = m.at.y;
      ladder.current.visible = !!a.ladder && up > 0.25;
      ladder.current.position.set(m.at.x, up, m.at.z);
      ladder.current.rotation.y = m.yaw;
      ladder.current.children.forEach((c, i) => {
        if (i < 4) {
          c.scale.y = up;
          c.position.y = -up / 2;
          c.rotation.x = (i < 2 ? 1 : -1) * -Math.atan2(0.22, up);
        } else c.visible = (i - 4) * 0.42 < up - 0.1;
      });
    }

    placeBubble(m.top.set(m.at.x, m.at.y + m.hop + 3.25, m.at.z), camera, size);
  });

  return (
    <group>
      <group ref={root}>
        {SIDES.map((side) => (
          <group key={side} ref={feet[side]}>
            <mesh position={[0, 0.14, 0.09]} scale={[0.21, 0.15, 0.32]} castShadow><sphereGeometry args={[1, 28, 20]} /><meshStandardMaterial color="#3a2115" roughness={0.45} /></mesh>
            <mesh position={[0, 0.42, 0]} castShadow><capsuleGeometry args={[0.18, 0.34, 8, 20]} /><Cloth /></mesh>
          </group>
        ))}
        <group ref={torso}>
          <Body />
          <group ref={head} position={[0, 2.12, 0.02]}>
            <mesh scale={[0.74, 0.7, 0.7]} castShadow><sphereGeometry args={[1, 48, 36]} /><Skin /></mesh>
            {[-1, 1].map((s) => <mesh key={s} position={[s * 0.73, -0.04, 0]} scale={[0.1, 0.15, 0.12]} castShadow><sphereGeometry args={[1, 20, 16]} /><Skin /></mesh>)}
            <mesh position={[0, -0.05, 0.71]} scale={[0.09, 0.075, 0.08]}><sphereGeometry args={[1, 20, 16]} /><meshStandardMaterial color="#b97650" roughness={0.6} /></mesh>
            {[-1, 1].map((s) => <mesh key={s} position={[s * 0.43, -0.18, 0.52]} rotation-y={s * 0.65} scale={[0.13, 0.09, 0.03]}><sphereGeometry args={[1, 20, 16]} /><meshStandardMaterial color="#dc8263" roughness={0.9} /></mesh>)}
            <group ref={lids} position={[0, 0.05, 0]}>
              {[-1, 1].map((s) => (
                <group key={s} position={[s * 0.26, 0, 0.625]} rotation-y={s * 0.3}>
                  <mesh scale={[0.09, 0.125, 0.06]}><sphereGeometry args={[1, 24, 18]} /><meshStandardMaterial color="#1d0f08" roughness={0.15} /></mesh>
                  <mesh position={[0.03, 0.045, 0.055]}><sphereGeometry args={[0.026, 12, 10]} /><meshBasicMaterial color="#ffffff" /></mesh>
                </group>
              ))}
            </group>
            <group ref={brows}>
              {[-1, 1].map((s) => <mesh key={s} position={[s * 0.27, 0.33, 0.62]}><capsuleGeometry args={[0.026, 0.14, 6, 12]} /><meshStandardMaterial color={HAIR} roughness={0.8} /></mesh>)}
            </group>
            <group ref={face} position={[0, -0.24, 0.645]} rotation-x={0.22}><Mouths /></group>
            <Hair />
            <group ref={cap}><Cap /></group>
            <Glasses />
            <Hoops />
          </group>
        </group>
      </group>

      {SIDES.map((side) => (
        <group key={side}>
          <Hose ref={hoses[side]} radius={0.115} colour={SHIRT} />
          <group ref={mitts[side]}>
            <mesh castShadow><sphereGeometry args={[0.17, 24, 18]} /><Skin /></mesh>
            <mesh position={[side === 'right' ? 0.12 : -0.12, 0.08, 0.05]} castShadow><sphereGeometry args={[0.07, 16, 12]} /><Skin /></mesh>
            {side === 'right' && <mesh ref={thumb} position={[0, 0.24, 0]} visible={false} castShadow><capsuleGeometry args={[0.065, 0.16, 6, 14]} /><Skin /></mesh>}
            {side === 'right' && (
              <group ref={fan} visible={false}>
                <mesh position-y={0.55} scale={[0.4, 0.44, 0.03]} castShadow><sphereGeometry args={[1, 28, 18]} /><meshStandardMaterial color="#d9a35c" roughness={0.8} /></mesh>
                <mesh position-y={0.12}><cylinderGeometry args={[0.035, 0.035, 0.36, 10]} /><meshStandardMaterial color="#6f4526" roughness={0.7} /></mesh>
              </group>
            )}
          </group>
        </group>
      ))}
      <mesh ref={bean} visible={false} scale={[0.1, 0.14, 0.08]} castShadow><sphereGeometry args={[1, 18, 14]} /><meshStandardMaterial color="#5a2f17" roughness={0.4} /></mesh>
      <group ref={ladder} visible={false}>
        {([[-0.4, 0.12], [0.4, 0.12], [-0.4, -0.32], [0.4, -0.32]] as const).map(([x, z], i) => <mesh key={i} position={[x, 0, z]} castShadow><boxGeometry args={[0.09, 1, 0.07]} /><Wood /></mesh>)}
        {Array.from({ length: 16 }, (_, i) => <mesh key={i} position={[0, -0.04 - i * 0.42, i ? 0.1 + i * 0.03 : -0.05]} castShadow><boxGeometry args={i ? [0.8, 0.07, 0.12] : [0.92, 0.08, 0.6]} /><Wood /></mesh>)}
      </group>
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
function placeBubble(top: Vector3, camera: Parameters<Vector3['project']>[0], size: { width: number; height: number }) {
  const { el } = bubble;
  if (!el) return;
  top.project(camera);
  const [x, y] = [(top.x * 0.5 + 0.5) * size.width, (0.5 - top.y * 0.5) * size.height];
  const [w, h] = [el.offsetWidth, el.offsetHeight];
  const flip = x + 18 + w > size.width - 10;
  const left = clamp(flip ? x - 18 - w : x + 18, 10, Math.max(10, size.width - w - 10));
  const up = clamp(y - h, 10, Math.max(10, size.height - h - 10));
  el.style.transform = `translate(${Math.round(left)}px, ${Math.round(up)}px)`;
  el.style.borderRadius = flip ? '1.1rem 1.1rem 0.2rem 1.1rem' : '';
  el.style.opacity = top.z < 1 ? '1' : '0';
}

const Skin = () => <meshStandardMaterial color={SKIN} roughness={0.62} />;
const Wood = () => <meshStandardMaterial color="#b98150" roughness={0.7} />;
function Cloth() {
  return <meshStandardMaterial color={useColour('overalls')} roughness={0.85} />;
}

function Body() {
  const extra = useShop((s) => s.using.extra);
  const accent = useColour('extra');
  return (
    <group>
      <mesh position={[0, 1.2, 0]} scale={[1, 1, 0.86]} castShadow><capsuleGeometry args={[0.46, 0.42, 12, 32]} /><meshStandardMaterial color={SHIRT} roughness={0.85} /></mesh>
      {/* Overalls: trousers up to the waist, a bib and two straps. */}
      <mesh position={[0, 0.88, 0]} scale={[1, 1, 0.88]} castShadow><capsuleGeometry args={[0.49, 0.2, 12, 32]} /><Cloth /></mesh>
      <mesh position={[0, 1.27, 0.2]} scale={[0.34, 0.33, 0.25]} castShadow><sphereGeometry args={[1, 28, 20]} /><Cloth /></mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.27, 1.42, 0.03]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.36, 0.05, 10, 28, Math.PI]} /><Cloth /></mesh>
          <mesh position={[s * 0.25, 1.42, 0.405]}><sphereGeometry args={[0.052, 14, 10]} /><meshStandardMaterial color="#d8a85e" metalness={0.9} roughness={0.3} /></mesh>
        </group>
      ))}
      <mesh position={[0, 1.22, 0.45]} rotation-x={-0.05} scale={[0.16, 0.12, 0.02]}><sphereGeometry args={[1, 20, 14]} /><meshStandardMaterial color="#f4e9d8" roughness={0.9} /></mesh>
      {extra === 'bow' && (
        <group position={[0, 1.6, 0.37]}>
          {[-1, 1].map((s) => <mesh key={s} position-x={s * 0.13} rotation-z={(s * Math.PI) / 2} castShadow><coneGeometry args={[0.1, 0.2, 18]} /><meshStandardMaterial color={accent} roughness={0.6} /></mesh>)}
          <mesh><sphereGeometry args={[0.055, 14, 10]} /><meshStandardMaterial color={accent} roughness={0.6} /></mesh>
        </group>
      )}
      {extra === 'scarf' && (
        <group>
          <mesh position={[0, 1.58, 0]} rotation-x={Math.PI / 2} castShadow><torusGeometry args={[0.35, 0.12, 14, 32]} /><meshStandardMaterial color={accent} roughness={0.9} /></mesh>
          <mesh position={[0.2, 1.3, 0.43]} rotation-z={0.12} castShadow><boxGeometry args={[0.2, 0.52, 0.06]} /><meshStandardMaterial color={accent} roughness={0.9} /></mesh>
        </group>
      )}
    </group>
  );
}

function Mouths() {
  const ink = <meshStandardMaterial color="#4a1c10" roughness={0.6} />;
  const arc = (name: Mood, radius: number, length: number, turn: number, y = 0) => (
    <mesh name={name} position-y={y} rotation-z={turn}><torusGeometry args={[radius, 0.022, 8, 24, length]} />{ink}</mesh>
  );
  return (
    <>
      {arc('calm', 0.13, 1.9, -Math.PI / 2 - 0.95, 0.06)}
      <mesh name="happy" visible={false} rotation-z={Math.PI} position-y={0.03}><circleGeometry args={[0.15, 28, 0, Math.PI]} /><meshStandardMaterial color="#6b2214" roughness={0.6} side={2} /></mesh>
      {arc('worry', 0.12, 1.7, Math.PI / 2 - 0.85, -0.14)}
      <mesh name="ouch" visible={false} position-y={-0.03} scale={[0.085, 0.11, 0.03]}><sphereGeometry args={[1, 20, 16]} />{ink}</mesh>
    </>
  );
}

function Hair() {
  const style = useShop((s) => s.using.hair);
  const mat = <meshStandardMaterial color={HAIR} roughness={0.75} />;
  const ball = (p: Three, r: number, key?: number) => <mesh key={key} position={p} castShadow><sphereGeometry args={[r, 22, 16]} />{mat}</mesh>;
  return (
    <group>
      {/* The back and sides, under every style. */}
      <mesh position={[0, 0.05, -0.07]} rotation-x={-0.5} scale={[0.775, 0.73, 0.73]} castShadow><sphereGeometry args={[1, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.53]} />{mat}</mesh>
      {style === 'bun' && ball([0, 0.35, -0.8], 0.29)}
      {style === 'curls' && Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * Math.PI; return ball([Math.cos(a) * 0.78, -0.04 + (i % 2) * 0.16, -0.12 - Math.sin(a) * 0.62], 0.23, i); })}
    </group>
  );
}

function Cap() {
  const kind = useShop((s) => s.using.cap);
  const colour = useColour('cap');
  const cloth = <meshStandardMaterial color={colour} roughness={0.85} side={2} />;
  if (kind === 'beret')
    return (
      <group position={[0.08, 0.53, -0.02]} rotation={[-0.12, 0, -0.2]}>
        <mesh scale={[0.84, 0.25, 0.8]} castShadow><sphereGeometry args={[1, 36, 24]} />{cloth}</mesh>
        <mesh position-y={0.28} castShadow><capsuleGeometry args={[0.035, 0.1, 6, 10]} />{cloth}</mesh>
      </group>
    );
  return (
    <group position={[0, 0.28, 0]} rotation-x={-0.1}>
      <mesh scale={[0.8, 0.58, 0.78]} castShadow><sphereGeometry args={[1, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />{cloth}</mesh>
      <mesh rotation-x={Math.PI / 2} scale={[1, 0.975, 1]}><torusGeometry args={[0.795, 0.045, 12, 48]} />{cloth}</mesh>
      <mesh position={[0, 0.01, 0.8]} rotation-x={0.16} scale={[0.52, 0.045, 0.42]} castShadow><sphereGeometry args={[1, 32, 18]} />{cloth}</mesh>
      <mesh position={[0, 0.28, 0.69]} rotation-x={-0.5} scale={[0.12, 0.16, 0.05]}><sphereGeometry args={[1, 20, 14]} /><meshStandardMaterial color="#e8c48d" roughness={0.6} /></mesh>
    </group>
  );
}

function Glasses() {
  const on = useShop((s) => s.using.face === 'glasses');
  const gold = <meshStandardMaterial color="#c79a55" metalness={0.9} roughness={0.3} />;
  if (!on) return null;
  return (
    <group position={[0, 0.05, 0.7]}>
      {[-1, 1].map((s) => <mesh key={s} position-x={s * 0.26} rotation-y={s * 0.2}><torusGeometry args={[0.185, 0.02, 10, 36]} />{gold}</mesh>)}
      <mesh rotation-z={Math.PI / 2}><cylinderGeometry args={[0.018, 0.018, 0.16, 10]} />{gold}</mesh>
    </group>
  );
}

function Hoops() {
  const on = useShop((s) => s.using.extra === 'hoops');
  return on && [-1, 1].map((s) => <mesh key={s} position={[s * 0.78, -0.27, 0.02]} rotation-y={Math.PI / 2} castShadow><torusGeometry args={[0.1, 0.022, 10, 28]} /><meshStandardMaterial color="#d9a441" metalness={0.9} roughness={0.25} /></mesh>);
}

const UP = new Vector3(0, 1, 0);
/** A rod between two points. */
export function lay(mesh: { position: Vector3; quaternion: Quaternion; scale: Vector3 }, from: Vector3, to: Vector3, way: Vector3) {
  way.subVectors(to, from);
  const length = way.length();
  mesh.position.addVectors(from, to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(UP, way.normalize());
  mesh.scale.y = length;
}
