/** The guest: walks up, orders, wanders off while you work, then comes back to taste the drink. */
import { useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef, useState } from 'react';
import { Quaternion, Vector3, type Group } from 'three';
import { stage } from '../store/director';
import { guestAt, isServed, useGuest } from '../store/useGuest';
import { useBrew } from '../store/useBrew';
import { useHost } from '../store/useHost';
import { useOrder } from '../store/useOrder';
import { bubble, guest } from './guestSpot';
import { aimEyes, Arm, blink, clamp, damp, Head, moveArm, SHOULDER, Torso, type Mood } from './Person';
import { useFigure } from './useFigure';

/** At the counter, and out of sight past the camera. Both move along with the work area. */
const COUNTER = { x: 2.3, z: 7.4 };
const AWAY = { x: -5, z: 17 };
/** Turned a little towards the camera, as an actor would, so you can read their face. */
const STANCE = Math.PI - 0.75;
const SPEED = 9;

export function Customer({ calm }: { calm: boolean }) {
  const figure = useFigure();
  const [shown, setShown] = useState(() => useGuest.getState().visit);
  const person = guestAt(shown);
  const root = useRef<Group>(null);
  const body = useRef<Group>(null);
  const head = useRef<Group>(null);
  const eyes = useRef<Group>(null);
  const arms = { right: useRef<Group>(null), left: useRef<Group>(null) };
  const { camera, size } = useThree();
  const mood = useMemo<Mood>(() => ({ value: 0 }), []);
  const m = useRef({ x: AWAY.x, z: AWAY.z, turn: STANCE, speed: 0, stride: 0, clock: 0, lid: 0, nextBlink: 1.5, since: 0, said: 0, hands: { right: new Vector3(-1.9, 0.5, 1), left: new Vector3(1.9, 0.5, 1) } }).current;
  const v = useMemo(() => ({ shoulder: new Vector3(), hand: new Vector3(), facing: new Quaternion(), up: new Vector3(0, 1, 0), at: new Vector3() }), []);

  useFrame((_, delta) => {
    if (!root.current || !body.current || !head.current) return;
    const dt = Math.min(delta, 0.05);
    const away = useBrew.getState().active;
    root.current.visible = !away;
    if (away) return;
    const order = useOrder.getState();
    const { visit, reaction, talk: line } = useGuest.getState();
    const served = isServed(order);
    // They wait for the close-up of the cup to finish before stepping in.
    const arriving = useHost.getState().stage !== 'in';
    const wanted = !arriving && visit === shown && (order.station === 'drink' || (served && stage.action !== 'serve' && !(order.closeUp && !guest.here)));
    const corner = stage.corner;
    const goal = wanted ? COUNTER : AWAY;
    const [gx, gz] = [goal.x + corner, goal.z];

    // Out of sight: jump to the right end of the bar, and let the next guest take over.
    if (!guest.here && m.z > AWAY.z - 0.5) {
      m.x = AWAY.x + corner;
      if (visit !== shown) return setShown(visit);
    }
    const [dx, dz] = [gx - m.x, gz - m.z];
    const left = Math.hypot(dx, dz);
    const pace = calm ? 1e4 : Math.min(SPEED, left * 3.2);
    m.speed = damp(m.speed, pace, 8, dt);
    const step = Math.min(left, (calm ? 1e4 : m.speed) * dt);
    if (left > 1e-3) {
      m.x += (dx / left) * step;
      m.z += (dz / left) * step;
    }
    const walking = calm ? 0 : clamp(left / 1.5, 0, 1);
    m.clock += dt;
    m.stride += dt * 8.5 * walking;
    const near = wanted && left < 2.5;
    m.since = near ? m.since + dt : 0;
    root.current.visible = !!figure && !order.closeUp && (wanted || left > 0.5);
    Object.assign(guest, { x: m.x, z: m.z, here: near });

    const sway = Math.sin(m.stride) * walking;
    const heading = walking > 0.5 ? Math.atan2(dx, dz) : STANCE;
    // Turn the short way round.
    const swing = Math.atan2(Math.sin(heading - m.turn), Math.cos(heading - m.turn));
    m.turn += swing * (calm ? 1 : 1 - Math.exp(-5 * dt));
    const breath = calm ? 0 : Math.sin(m.clock * 1.35) * 0.03;
    body.current.position.set(m.x, breath + Math.abs(Math.cos(m.stride)) * 0.16 * walking - 0.1, m.z);
    body.current.rotation.set(served ? 0.09 : 0.03, m.turn, -sway * 0.04, 'YXZ');
    body.current.updateMatrixWorld();

    // Looks at the barista, then down at the drink. The verdict shows in the face and the neck.
    const tasting = served && !reaction;
    const happy = reaction ? (reaction.hearts >= 4 ? 1 : reaction.hearts === 3 ? 0 : -1) : 0.45;
    mood.value = damp(mood.value, happy, 5, dt);
    const t = calm ? 0 : m.since;
    const nod = reaction && happy > 0 ? Math.sin(m.clock * 7) * 0.1 : 0;
    const shake = reaction && happy < 0 ? Math.sin(m.clock * 6) * 0.16 : 0;
    const talk = !served && near && t < 3.2 && !calm ? Math.sin(m.clock * 9) * 0.035 : 0;
    const pitch = tasting ? 0.42 : 0.02 + nod + talk;
    const ease = calm ? 1 : 1 - Math.exp(-8 * dt);
    head.current.rotation.x += (pitch - head.current.rotation.x) * ease;
    // Straight ahead of the stance is the camera side, so the head turns back to the barista.
    head.current.rotation.y += ((walking > 0.5 ? 0 : (reaction ? -0.05 : 0.3)) + shake - head.current.rotation.y) * ease;
    const gaze = tasting ? 0.3 : 0;
    aimEyes(eyes.current, gaze, blink(m, gaze, calm, dt));

    v.facing.setFromAxisAngle(v.up, m.turn);
    const hello = !served && near && line === 0 && !calm;
    // Explains the order with one hand.
    if (line < 2) m.said = 0;
    else m.said += dt;
    const gesture = !served && near && !calm && line === 2 && m.said > 0.2 && m.said < 3 ? Math.sin(m.said * 4.2) * 0.35 + 1 : 0;
    for (const side of ['right', 'left'] as const) {
      const s = side === 'right' ? -1 : 1;
      // Body space: x across, y up, z ahead. At their sides, on the counter, or waving an idea along.
      const swingArm = Math.sin(m.stride) * s * walking * 1.1;
      if (walking > 0.5 || !near) v.hand.set(s * 2.35, -0.55, 0.3 + swingArm);
      else if (served) v.hand.set(s * 1.45, 1.05, 3.1);
      else if (hello && s < 0) v.hand.set(-2.55 + Math.sin(m.clock * 9) * 0.3, 7, 1.3);
      else v.hand.set(s * (1.5 + 0.25 * gesture * (s < 0 ? 1 : 0)), 0.75 + (s < 0 ? gesture * 2.6 : 0), 2.9);
      m.hands[side].lerp(v.hand, calm ? 1 : 1 - Math.exp(-7 * dt));
      v.hand.copy(m.hands[side]);
      body.current.localToWorld(v.hand);
      v.shoulder.set(s * SHOULDER.x, SHOULDER.y, SHOULDER.z).applyMatrix4(body.current.matrixWorld);
      moveArm(arms[side].current, v.shoulder, v.hand, { side, palm: near && walking < 0.5 && !(gesture && s < 0) ? 'down' : 'in', grip: false, wave: hello && s < 0, facing: v.facing, ease: calm ? 1 : 1 - Math.exp(-12 * dt) });
    }

    // Speech bubble: above the head, but always fully on screen.
    if (bubble.el) {
      if (bubble.from === 'barista') v.at.set(corner + 2.85, 9.7, -2.9).project(camera);
      else v.at.set(m.x, 9.6 * person.size, m.z).project(camera);
      const { offsetWidth: w, offsetHeight: h } = bubble.el;
      const px = clamp((v.at.x * 0.5 + 0.5) * size.width - w * 0.35, 12, size.width - w - 12);
      const py = clamp((0.5 - v.at.y * 0.5) * size.height - h - 10, size.height <= 640 && size.width < 1024 ? 12 : 64, size.height * 0.5);
      bubble.el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
      bubble.el.style.opacity = near || arriving ? '1' : '0';
    }
  });

  return (
    <group ref={root} visible={false}>
      <group ref={body} scale={person.size}>
        {figure && <Torso figure={figure} shirt={person.shirt} skin={person.skin} />}
        <group ref={head} position={[0, 6.95, -0.35]}>{figure && <Head figure={figure} eyes={eyes} style={person.style} skin={person.skin} hair={person.hair} mood={mood} />}</group>
      </group>
      <Arm group={arms.right} side="right" figure={figure} shirt={person.shirt} skin={person.skin} />
      <Arm group={arms.left} side="left" figure={figure} shirt={person.shirt} skin={person.skin} />
    </group>
  );
}
