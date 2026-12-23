/** The guest: the same small size as the barista. Walks along the bar, orders, wanders off while you work, then comes back to taste. */
import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import type { Group } from 'three';
import { stage } from '../store/director';
import { useBrew } from '../store/useBrew';
import { guestAt, isServed, useGuest } from '../store/useGuest';
import { useHost } from '../store/useHost';
import { useOrder } from '../store/useOrder';
import { useShop } from '../store/useShop';
import type { Act } from './act';
import { Folk, useFolk } from './Folk';
import { guest } from './guestSpot';
import type { Vec } from './poses';

/** Beside the drink, and out of sight along the front of the bar. Both move along with the work area. */
const COUNTER = { x: 1.05, z: 3.35 };
const AWAY = { x: -13, z: 4.3 };

export function Customer({ calm }: { calm: boolean }) {
  const [shown, setShown] = useState(() => useGuest.getState().visit);
  const person = guestAt(shown);
  const root = useRef<Group>(null);
  const { rig, m, drive } = useFolk();
  const said = useRef(0);

  useFrame((_, delta) => {
    if (!root.current) return;
    // Gives you a clear view of the barista while you dress them.
    const away = useBrew.getState().active || useShop.getState().open;
    const order = useOrder.getState();
    const { visit, reaction, talk } = useGuest.getState();
    const served = isServed(order);
    const arriving = useHost.getState().stage !== 'in';
    // They wait for the close-up of the cup to finish before stepping in.
    const wanted = !away && !arriving && visit === shown && (order.station === 'drink' || (served && stage.action !== 'serve' && !(order.closeUp && !guest.here)));
    const spot = wanted ? COUNTER : AWAY;
    const x = spot.x + stage.corner;
    const gone = !wanted && Math.abs(m.at.x - x) < 1;

    // Out of sight: let the next guest take over.
    if (gone && visit !== shown) return setShown(visit);
    const near = wanted && Math.hypot(m.at.x - x, m.at.z - spot.z) < 0.8;
    Object.assign(guest, { x: m.at.x, z: m.at.z, here: near });
    said.current = talk < 2 || !near ? 0 : said.current + delta;

    const t = calm ? 0 : m.clock;
    const barista: Vec = [stage.corner + 4.7, 2.5, 2.9];
    const a: Act = { feet: [x, 0, spot.z], yaw: 0.5, own: true, mood: 'calm', right: [-0.52, 1.06, 0.12], left: [0.52, 1.06, 0.12], look: near ? barista : undefined };
    if (near && served && !reaction) Object.assign(a, { look: [stage.corner + 2.7, 1, 2.5], left: [0.62, 1.4, 0.62], pitch: 0.14 });
    else if (near && served && reaction) {
      const good = reaction.hearts >= 4;
      const bad = reaction.hearts < 3;
      Object.assign(a, { mood: good ? 'happy' : bad ? 'worry' : 'calm', left: [0.62, 1.4, 0.62] });
      if (good) a.right = [-0.12, 1.62, 0.44];
      if (good) a.pitch = 0.05 + Math.max(0, Math.sin(t * 2.4)) * 0.05;
      if (bad) a.shake = Math.sin(t * 3.4) * 0.12;
    } else if (near && talk === 0) Object.assign(a, { mood: 'happy', right: [-0.78 + Math.sin(t * 7) * 0.12, 2.72, 0.3] });
    // Explains the order with one hand.
    else if (near && talk === 2 && said.current > 0.2 && said.current < 3.4) a.right = [-0.5 + Math.sin(t * 2.6) * 0.14, 1.62 + Math.sin(t * 3.7) * 0.12, 0.6];
    else if (near) a.mood = 'happy';
    drive(a, delta, calm, 20);
    root.current.visible = !away && !order.closeUp && !gone;
  });

  return (
    <group ref={root} visible={false}>
      <Folk rig={rig} look={{ skin: person.skin, hair: person.hair, style: person.style, shirt: person.shirt, trousers: person.trousers, kurta: person.kurta, moustache: person.moustache }} />
    </group>
  );
}
