/** The oversized things he works with: the crank, one enormous bean, the lever, and a thermometer. */
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { Vector3, type Group, type Mesh, type Quaternion } from 'three';
import { BEANS } from '../model/beans';
import { stage } from '../store/director';
import { liveMilk } from '../store/milkRunner';
import { useLab } from '../store/useLab';
import { BEAN, beanX, CRANK, crankAngle, leverEnd } from './act';
import { beanHalf } from './bean';
import { damp, smoothstep } from './layout';
import { hands, SPOT } from './poses';
import { Wisp } from './Steam';

const Brass = () => <meshStandardMaterial color="#c79a55" metalness={0.95} roughness={0.28} />;
const Dark = () => <meshStandardMaterial color="#3a2115" roughness={0.6} />;

export function Props({ calm }: { calm: boolean }) {
  return (
    <>
      <Crank />
      <BigBean />
      <Lever calm={calm} />
      <Thermometer />
      <Grounds calm={calm} />
    </>
  );
}

export function Crank() {
  const arm = useRef<Group>(null);
  useFrame(() => arm.current && (arm.current.rotation.z = crankAngle()));
  return (
    <group position={CRANK.centre}>
      <mesh rotation-x={Math.PI / 2} position-z={-0.35}><cylinderGeometry args={[0.13, 0.13, 0.8, 20]} /><Brass /></mesh>
      <group ref={arm}>
        <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[0.24, 0.24, 0.14, 28]} /><Brass /></mesh>
        <mesh position-x={CRANK.radius / 2} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.06, 0.08, CRANK.radius, 16]} /><Brass /></mesh>
        <mesh position={[CRANK.radius, 0, 0.2]} rotation-x={Math.PI / 2} castShadow><capsuleGeometry args={[0.11, 0.2, 8, 18]} /><Dark /></mesh>
      </group>
    </group>
  );
}

export function BigBean() {
  const bean = useLab((s) => s.recipe.bean);
  const root = useRef<Group>(null);
  const roll = useRef<Group>(null);
  const halves = useMemo(() => [beanHalf(0), beanHalf(1)], []);
  useFrame(() => {
    if (!root.current || !roll.current) return;
    const { action, time } = stage;
    root.current.visible = action === 'beans' && time < 2.15;
    if (!root.current.visible) return;
    const x = beanX();
    root.current.position.set(x, BEAN.radius * 0.72, BEAN.z);
    // Rolls about its long side without slipping, then cracks into the hopper.
    roll.current.rotation.set(0, 0, -(x - BEAN.start) / (BEAN.radius * 0.72));
    root.current.scale.setScalar(BEAN.radius * smoothstep(0, 0.2, time) * (1 - smoothstep(1.4, 2.1, time)));
  });
  return (
    <group ref={root} visible={false}>
      <group ref={roll}>
        <group rotation-x={Math.PI / 2}>
          {halves.map((g, i) => <mesh key={i} geometry={g} castShadow receiveShadow><meshPhysicalMaterial color={BEANS[bean].colour} roughness={0.5} clearcoat={0.3} clearcoatRoughness={0.5} side={2} /></mesh>)}
        </group>
      </group>
    </group>
  );
}

/** Pulled down while the shot runs, with the barista hanging off the end. */
function Lever({ calm }: { calm: boolean }) {
  const rod = useRef<Mesh>(null);
  const grip = useRef<Mesh>(null);
  const m = useMemo(() => ({ k: 0, from: new Vector3(-1.55, 4.75, -0.55), to: new Vector3(), way: new Vector3() }), []);
  useFrame((_, dt) => {
    if (!rod.current || !grip.current) return;
    const { phase } = useLab.getState();
    m.k = damp(m.k, phase === 'idle' || phase === 'done' ? 0 : 1, calm ? 1e3 : 6, dt);
    m.to.fromArray(leverEnd(m.k));
    lay(rod.current, m.from, m.to, m.way);
    grip.current.position.copy(m.to);
  });
  return (
    <group>
      <mesh position={[-1.55, 4.75, -0.55]} castShadow><sphereGeometry args={[0.24, 28, 20]} /><Brass /></mesh>
      <mesh ref={rod} castShadow><cylinderGeometry args={[0.065, 0.085, 1, 18]} /><Brass /></mesh>
      <mesh ref={grip} rotation-z={Math.PI / 2} castShadow><capsuleGeometry args={[0.12, 0.62, 10, 20]} /><Dark /></mesh>
    </group>
  );
}

const TUBE = 1.5;
/** Clipped to the jug. The mark is at 60 degrees, where he shouts stop. */
function Thermometer() {
  const root = useRef<Group>(null);
  const red = useRef<Mesh>(null);
  useFrame(() => {
    if (!root.current || !red.current) return;
    const on = stage.action === 'steam';
    root.current.visible = on;
    if (!on) return;
    root.current.position.set(hands.left[0] - 0.95, hands.left[1] - 0.15, hands.left[2] + 0.55);
    const share = Math.min(1, liveMilk.state.temperature / 80);
    red.current.scale.y = Math.max(0.02, share * TUBE);
    red.current.position.y = (share * TUBE) / 2;
  });
  return (
    <group ref={root} visible={false}>
      <mesh><sphereGeometry args={[0.13, 20, 16]} /><meshStandardMaterial color="#c0392b" roughness={0.3} /></mesh>
      <mesh ref={red}><cylinderGeometry args={[0.045, 0.045, 1, 14]} /><meshStandardMaterial color="#c0392b" roughness={0.3} /></mesh>
      <mesh position-y={TUBE / 2 + 0.05}><capsuleGeometry args={[0.095, TUBE, 8, 20]} /><meshPhysicalMaterial color="#fffaf2" transparent opacity={0.32} roughness={0.08} /></mesh>
      <mesh position={[0, (60 / 80) * TUBE, 0]}><torusGeometry args={[0.105, 0.022, 8, 24]} /><Dark /></mesh>
    </group>
  );
}

/** Coffee piles up under the crank, and a cloud of dust if the grind is far too fine. */
function Grounds({ calm }: { calm: boolean }) {
  const pile = useRef<Mesh>(null);
  const bean = useLab((s) => s.recipe.bean);
  useFrame((_, dt) => {
    if (!pile.current) return;
    const { action, time } = stage;
    const goal = action === 'grind' ? Math.min(1, Math.max(0, time - 0.6) / 1.8) : action === 'tamp' ? 1 : 0.001;
    const s = damp(pile.current.scale.x, goal, calm ? 1e3 : 6, dt);
    pile.current.scale.setScalar(s);
    pile.current.position.y = 0.21 * s;
    pile.current.visible = s > 0.02;
  });
  const dusty = () => {
    const { recipe } = useLab.getState();
    return stage.action === 'grind' && stage.time > 0.9 && recipe.grind < BEANS[recipe.bean].start.grind - 45 ? 4 : 0;
  };
  return (
    <>
      <mesh ref={pile} position={[SPOT.grinder[0] + 1.75, 0, SPOT.grinder[2] + 1.9]} castShadow><coneGeometry args={[0.62, 0.42, 36]} /><meshStandardMaterial color="#4a2815" roughness={1} /></mesh>
      <Wisp at={dusty} position={[CRANK.centre[0] - 0.3, 3.1, CRANK.centre[2] + 1.1]} size={[3.2, 3]} color="#7d5430" calm={calm} key={bean} />
    </>
  );
}

const UP = new Vector3(0, 1, 0);
/** A rod between two points. */
function lay(mesh: { position: Vector3; quaternion: Quaternion; scale: Vector3 }, from: Vector3, to: Vector3, way: Vector3) {
  way.subVectors(to, from);
  const length = way.length();
  mesh.position.addVectors(from, to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(UP, way.normalize());
  mesh.scale.y = length;
}
