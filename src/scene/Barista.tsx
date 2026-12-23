/**
 * The person behind the bar. Poses come from poses.ts; this file makes the body follow:
 * arms bend to reach, wrists turn to hold, and the figure walks, breathes, looks and blinks.
 */
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { Vector3, type Group } from 'three';
import { DRINKS } from '../model/drinks';
import { stage } from '../store/director';
import { liveMilk } from '../store/milkRunner';
import { useGuest } from '../store/useGuest';
import { useHost } from '../store/useHost';
import { useOrder } from '../store/useOrder';
import { hands, OPEN, poseFor, sample, type Vec } from './poses';
import { guest } from './guestSpot';
import { aimEyes, Arm, blink, clamp, damp, Head, moveArm, SHOULDER, Torso, type Mood } from './Person';
import { useFigure } from './useFigure';
import { GLASS } from './vessels';

const STAND_Z = -2.9;
const SHIRT = '#efe3d0';
const APRON = '#b5553a';

/** Looking out at you rather than down at the work. */
const look3 = (look: Vec) => look[1] > 5;

export function Barista({ calm }: { calm: boolean }) {
  const figure = useFigure();
  const body = useRef<Group>(null);
  const headRef = useRef<Group>(null);
  const eyes = useRef<Group>(null);
  const arms = { right: useRef<Group>(null), left: useRef<Group>(null) };
  const mind = useRef({ x: 2.85, speed: 0, turn: 0, lean: 0, yaw: 0, pitch: 0.4, stride: 0, clock: 0, met: '', metAt: 0, lid: 0.3, nextBlink: 2 });
  const mood = useMemo<Mood>(() => ({ value: 0 }), []);
  const v = useMemo(() => ({ shoulder: new Vector3(), hand: new Vector3() }), []);

  useFrame((_, delta) => {
    if (!body.current || !headRef.current) return;
    const dt = Math.min(delta, 0.05);
    const m = mind.current;
    m.clock += dt;
    // The brew bar is a cut away, not a walk.
    const cut = Math.abs(stage.corner + 2.85 - m.x) > 30;
    const { drink } = useOrder.getState();
    const { action, time } = stage;
    const pose = poseFor(action, GLASS[DRINKS[drink].vessel].height, stage.target);
    const now = sample(pose.frames, time);
    // Between jobs, look up at whoever is ordering.
    // The welcome is for you, so they look straight out.
    const meeting = useHost.getState().stage;
    if (meeting !== m.met) Object.assign(m, { met: meeting, metAt: m.clock });
    const hosting = meeting !== 'in' && action === 'idle';
    const greeting = guest.here && (action === 'idle' || action === 'serve');
    const smiling = hosting || greeting || (action === 'hand' && look3(pose.look));
    const look: Vec = hosting ? [m.x + 1.4, 7.5, 13] : greeting ? [guest.x, 7.7, guest.z] : pose.look;
    mood.value = damp(mood.value, smiling ? 0.85 : 0.3, 4, dt);
    const carrying = action === 'carry';
    const shaking = action === 'shake';

    // Walk along the counter: weight shifts from foot to foot, faster steps for a faster walk.
    const before = m.x;
    m.x = damp(m.x, now.x, calm || cut ? 1e3 : carrying ? 14 : 5, dt);
    m.speed = cut ? 0 : damp(m.speed, (m.x - before) / Math.max(dt, 1e-3), 10, dt);
    const walking = calm ? 0 : clamp(Math.abs(m.speed) / 5, 0, 1);
    m.stride += dt * (4 + Math.abs(m.speed) * 0.55);
    const step = Math.sin(m.stride) * walking;
    const breath = calm ? 0 : Math.sin(m.clock * 1.5) * 0.03;

    const [dx, dy, dz] = [look[0] - m.x, look[1] - 7.6, look[2] - STAND_Z];
    const heading = clamp(m.speed * 0.09, -0.75, 0.75) * walking;
    m.turn = damp(m.turn, Math.atan2(dx, dz + 3) * 0.5 * (1 - walking) + heading, 6, dt);
    const reach = Math.max(now.right[2], now.left[2]);
    m.lean = damp(m.lean, 0.04 + Math.max(0, reach) * 0.07 * (1 - walking), 5, dt);
    body.current.position.set(m.x + step * 0.06, breath - 0.1 + Math.abs(Math.cos(m.stride)) * 0.13 * walking, STAND_Z);
    body.current.rotation.set(m.lean, m.turn, -step * 0.035, 'YXZ');

    m.yaw = damp(m.yaw, clamp(Math.atan2(dx, dz) - m.turn, -0.75, 0.75), 6, dt);
    m.pitch = damp(m.pitch, clamp(Math.atan2(-dy, Math.hypot(dx, dz)) * 0.7 - m.lean, -0.12, 0.55), 6, dt);
    headRef.current.rotation.set(m.pitch, m.yaw, step * 0.03, 'YXZ');

    // Lids follow the gaze, and close for a moment every few seconds.
    const gaze = clamp(m.pitch * 0.75, -0.05, 0.42);
    aimEyes(eyes.current, gaze, blink(m, gaze, calm, dt));
    body.current.updateMatrixWorld();

    const [bob, circle, speed] = calm ? [0, 0, 0] : (pose.busy ?? [0, 0, 0]);
    const settled = clamp((time - 0.4) * 4, 0, 1);
    const jugHeight = action === 'steam' && liveMilk.wand === 'swirl' ? 0.22 : 0;
    // Says hello back.
    const waving = !calm && (hosting ? meeting === 'name' && m.clock - m.metAt < 3.2 : greeting && action === 'idle' && useGuest.getState().talk === 1);
    const palms = pose.palms ?? [pose.item ? 'in' : 'down', 'down'];
    const grips = pose.grip ?? [!!pose.item && !OPEN.has(pose.item), false];

    (['right', 'left'] as const).forEach((side, i) => {
      const s = side === 'right' ? -1 : 1;
      const wave = waving && side === 'right';
      const to: Vec = wave ? [m.x - 2.7 + Math.sin(m.clock * 9) * 0.3, 7.1, -1.6] : now[side];
      const moves = side === 'right' || shaking;
      const goal: Vec = [
        to[0] + (moves ? settled * circle * Math.cos(m.clock * speed) : 0),
        to[1] + jugHeight + (moves ? settled * bob * Math.sin(m.clock * speed) : 0),
        to[2] + (moves ? settled * circle * Math.sin(m.clock * speed) : 0),
      ];
      const rate = calm || cut ? 1e3 : shaking ? 40 : 14;
      const h = hands[side];
      for (const k of [0, 1, 2] as const) h[k] = damp(h[k], goal[k], rate, dt);

      v.shoulder.set(s * SHOULDER.x, SHOULDER.y, SHOULDER.z).applyMatrix4(body.current!.matrixWorld);
      v.hand.fromArray(h);
      moveArm(arms[side].current, v.shoulder, v.hand, { side, palm: palms[i]!, grip: !!grips[i], wave, roll: side === 'right' && palms[0] === 'in' ? hands.tilt : 0, ease: calm ? 1 : 1 - Math.exp(-16 * dt) });
      // An out-of-reach hand is pulled back, along with what it holds.
      v.hand.toArray(h);
    });
    hands.tilt = damp(hands.tilt, now.tilt, 14, dt);
  });

  return (
    <group visible={!!figure}>
      <group ref={body} position={[2.85, 0, STAND_Z]}>
        {figure && <Torso figure={figure} shirt={SHIRT} />}
        {figure && <mesh geometry={figure.apron} scale={figure.apron.userData.scale} castShadow receiveShadow><meshStandardMaterial color={APRON} roughness={0.8} /></mesh>}
        <group ref={headRef} position={[0, 6.95, -0.35]}>{figure && <Head figure={figure} eyes={eyes} hair="#3a1f14" iris="#6b4021" earrings mood={mood} />}</group>
      </group>
      <Arm group={arms.right} side="right" figure={figure} shirt={SHIRT} />
      <Arm group={arms.left} side="left" figure={figure} shirt={SHIRT} />
    </group>
  );
}
