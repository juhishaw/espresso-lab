/** Grinder, syrups, ice, and whatever the barista is holding. */
import { RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { CatmullRomCurve3, Color, Object3D, Vector2, Vector3, type Group, type InstancedMesh, type Mesh, type MeshStandardMaterial } from 'three';
import { BRAND } from '../brand';
import { artPour } from '../latte/cupArt';
import { BEAN } from './act';
import { smallBean } from './bean';
import { BEANS } from '../model/beans';
import { DRINKS } from '../model/drinks';
import { FLAVOUR_IDS, FLAVOURS } from '../model/flavours';
import { CORNER, stage } from '../store/director';
import { liveMilk } from '../store/milkRunner';
import { useLab } from '../store/useLab';
import { useOrder } from '../store/useOrder';
import { drinkSpot } from './DrinkGlass';
import { edgeOpacity } from './glassMaterial';
import { PortafilterModel } from './Machine';
import { LIPS, turn } from './brewPoses';
import { hands, OPEN, poseFor, SPOT, type Item } from './poses';
import { GLASS } from './vessels';

export const Steel = ({ rough = 0.22 }: { rough?: number }) => <meshStandardMaterial color="#cfcdca" metalness={1} roughness={rough} />;
export const Black = () => <meshStandardMaterial color="#1a1918" roughness={0.6} metalness={0.2} />;
export const Clear = () => <meshStandardMaterial color="#f4f6f6" transparent roughness={0.05} envMapIntensity={2} depthWrite={false} onBeforeCompile={edgeOpacity} />;
export const v2 = (points: [number, number][]) => points.map(([x, y]) => new Vector2(x, y));

export function BarTools() {
  return (
    <group>
      <Grinder />
      <Syrups />
      <IceBucket />
      <TampStation />
      <Held />
      <Pour />
      <FallingBeans />
      <ArtCorner />
    </group>
  );
}

export function Grinder() {
  const bean = useLab((s) => s.recipe.bean);
  const shaker = useRef<Group>(null);
  const grounds = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const on = stage.action === 'grind' && stage.time > 0.8 && stage.time < 2.5;
    if (shaker.current) shaker.current.position.x = on ? Math.sin(clock.elapsedTime * 90) * 0.008 : 0;
    if (grounds.current) grounds.current.visible = on;
  });
  const hopper = useMemo(() => v2([[0.34, 0], [0.4, 0.05], [0.86, 0.95], [0.88, 1.5]]), []);
  const fill = useMemo(() => v2([[0.001, 0.02], [0.33, 0.02], [0.8, 0.9], [0.82, 1.12], [0.5, 1.2], [0.001, 1.24]]), []);
  return (
    <group position={SPOT.grinder} rotation-y={-0.25}>
      <group ref={shaker}>
        <RoundedBox args={[1.7, 0.25, 2.2]} radius={0.06} position={[0, 0.13, 0.25]} castShadow receiveShadow><Black /></RoundedBox>
        <RoundedBox args={[1.45, 3.5, 1.35]} radius={0.12} smoothness={4} position={[0, 1.95, -0.1]} castShadow receiveShadow><Black /></RoundedBox>
        <RoundedBox args={[1.5, 0.05, 1.4]} radius={0.02} position={[0, 3.2, -0.1]}><Steel /></RoundedBox>
        <mesh position={[0, 2.75, 0.72]} rotation-x={0.35} castShadow><cylinderGeometry args={[0.24, 0.17, 0.55, 28]} /><Steel /></mesh>
        <mesh position={[0, 1.75, 0.62]} castShadow><boxGeometry args={[0.5, 0.1, 0.5]} /><Steel /></mesh>
        <group position={[0, 3.72, -0.1]}>
          <mesh castShadow><latheGeometry args={[fill, 40]} /><meshStandardMaterial color={BEANS[bean].colour} roughness={0.5} /></mesh>
          <HopperBeans />
          <mesh renderOrder={3}><latheGeometry args={[hopper, 48]} /><Clear /></mesh>
          <mesh position-y={1.53} castShadow><cylinderGeometry args={[0.92, 0.92, 0.08, 48]} /><Black /></mesh>
        </group>
      </group>
      <mesh ref={grounds} position={[0, 2.2, 0.82]} visible={false}><cylinderGeometry args={[0.05, 0.13, 0.75, 12]} /><meshStandardMaterial color="#4a2a17" roughness={1} /></mesh>
    </group>
  );
}

const IN_HOPPER = 230;
/** Packed against the glass and heaped on top, where you can see them. */
function HopperBeans() {
  const bean = useLab((s) => s.recipe.bean);
  const mesh = useRef<InstancedMesh>(null);
  const shape = useMemo(smallBean, []);
  useLayoutEffect(() => {
    const d = new Object3D();
    for (let i = 0; i < IN_HOPPER; i++) {
      const a = i * 2.39996;
      const heap = i % 4 === 0;
      const up = Math.sqrt(i / IN_HOPPER);
      const r = heap ? 0.78 * Math.sqrt(((i / 4) * 0.7549) % 1) : 0.35 + up * 0.46;
      d.position.set(Math.cos(a) * r, heap ? 1.24 - r * r * 0.18 : 0.08 + up * 1.08, Math.sin(a) * r);
      d.rotation.set(Math.sin(i * 12.9) * 3, i * 1.7, Math.sin(i * 78.2) * 3);
      d.scale.setScalar(0.1);
      d.updateMatrix();
      mesh.current?.setMatrixAt(i, d.matrix);
    }
    if (mesh.current) mesh.current.instanceMatrix.needsUpdate = true;
  }, []);
  return <instancedMesh ref={mesh} args={[shape, undefined, IN_HOPPER]} frustumCulled={false} castShadow receiveShadow><meshStandardMaterial color={BEANS[bean].colour} roughness={0.42} /></instancedMesh>;
}

function Syrups() {
  const pumps = useRef<(Group | null)[]>([]);
  const bottle = useMemo(() => v2([[0.001, 0], [0.23, 0], [0.25, 0.04], [0.25, 1.35], [0.2, 1.6], [0.1, 1.75], [0.1, 1.95], [0.001, 1.95]]), []);
  useFrame((_, dt) => {
    pumps.current.forEach((p, i) => {
      if (!p) return;
      const down = stage.action === 'pump' && stage.target === i && stage.time > 0.4 && stage.time < 0.85;
      p.position.y += ((down ? -0.3 : 0) - p.position.y) * Math.min(1, dt * 16);
    });
  });
  return (
    <group>
      {FLAVOUR_IDS.map((id, i) => (
        <group key={id} position={SPOT.syrup(i)}>
          <mesh castShadow><latheGeometry args={[bottle, 32]} /><meshPhysicalMaterial color={FLAVOURS[id].colour} roughness={0.16} clearcoat={1} /></mesh>
          <mesh position-y={0.72}><cylinderGeometry args={[0.254, 0.254, 0.62, 32, 1, true]} /><meshStandardMaterial color="#e6e0d5" roughness={0.9} /></mesh>
          <mesh position-y={2}><cylinderGeometry args={[0.12, 0.12, 0.14, 20]} /><Black /></mesh>
          <group ref={(g) => void (pumps.current[i] = g)}>
            <mesh position-y={2.25}><cylinderGeometry args={[0.03, 0.03, 0.5, 10]} /><Steel /></mesh>
            <mesh position={[0, 2.52, 0.1]} castShadow><boxGeometry args={[0.13, 0.08, 0.45]} /><Black /></mesh>
          </group>
        </group>
      ))}
    </group>
  );
}

/** A clear stretch of counter for pouring: a round board, spare cups, a folded cloth. */
function ArtCorner() {
  const cup = useMemo(() => v2([[0.001, 0], [0.34, 0], [0.4, 0.06], [0.68, 0.62], [0.64, 0.62], [0.34, 0.1], [0.001, 0.09]]), []);
  return (
    <group position={[SPOT.drink[0] + CORNER.art, 0, SPOT.drink[2]]}>
      <mesh position-y={0.012} receiveShadow><cylinderGeometry args={[1.7, 1.7, 0.05, 56]} /><meshStandardMaterial color="#8a6646" roughness={0.65} /></mesh>
      {[0, 0.34, 0.68].map((y) => (
        <mesh key={y} position={[4.3, y, -0.9]} castShadow receiveShadow><latheGeometry args={[cup, 40]} /><meshStandardMaterial color="#e9e4db" roughness={0.5} side={2} /></mesh>
      ))}
      <RoundedBox args={[1.5, 0.16, 1]} radius={0.06} position={[4.1, 0.08, 0.9]} rotation-y={0.2} castShadow receiveShadow><meshStandardMaterial color="#6f7a80" roughness={0.95} /></RoundedBox>
    </group>
  );
}

/** Only out while a cold drink is being built, so it is never in the way of the crates at the machine. */
function IceBucket() {
  const cold = useOrder((s) => s.station === 'build' && DRINKS[s.drink].temperature === 'cold');
  const wall = useMemo(() => v2([[0.001, 0], [0.55, 0], [0.6, 0.05], [0.68, 1.1], [0.72, 1.12], [0.64, 1.12], [0.56, 0.1], [0.001, 0.1]]), []);
  if (!cold) return null;
  return (
    <group position={SPOT.ice}>
      <mesh castShadow receiveShadow><latheGeometry args={[wall, 40]} /><meshStandardMaterial color="#cfcdca" metalness={1} roughness={0.3} side={2} /></mesh>
      {[[-0.25, 0.1], [0.22, -0.15], [0.1, 0.3], [-0.1, -0.28], [0.32, 0.18], [-0.38, -0.12]].map(([x, z], i) => (
        <RoundedBox key={i} args={[0.36, 0.36, 0.36]} radius={0.05} position={[x!, 0.95 + (i % 3) * 0.06, z!]} rotation={[i, i * 2, i]}>
          <meshStandardMaterial color="#e8f2f5" transparent opacity={0.7} roughness={0.1} envMapIntensity={1.8} />
        </RoundedBox>
      ))}
    </group>
  );
}

/** The mat, and the tamper that rides under the barista's palm. */
function TampStation() {
  const tamper = useRef<Group>(null);
  const parked = useMemo(() => new Vector3(SPOT.mat[0] - 0.2, 0.1, SPOT.mat[2] - 1.3), []);
  const at = useMemo(() => new Vector3(), []);
  useFrame((_, dt) => {
    if (!tamper.current) return;
    const used = stage.action === 'tamp' && stage.time > 0.35 && stage.time < 2.2;
    if (used) at.set(hands.right[0], hands.right[1] - 1.32, hands.right[2]);
    else at.copy(parked);
    tamper.current.position.lerp(at, Math.min(1, dt * (used ? 30 : 8)));
  });
  const grip = useMemo(() => v2([[0.001, 0.2], [0.1, 0.2], [0.1, 0.4], [0.2, 0.75], [0.19, 1], [0.1, 1.08], [0.001, 1.1]]), []);
  return (
    <group>
      <RoundedBox args={[2.2, 0.1, 1.7]} radius={0.04} position={[SPOT.mat[0] + 0.1, 0.05, SPOT.mat[2]]} receiveShadow><meshStandardMaterial color="#22201e" roughness={0.95} /></RoundedBox>
      <group ref={tamper} position={parked}>
        <mesh position-y={0.09} castShadow><cylinderGeometry args={[0.6, 0.6, 0.18, 40]} /><Steel /></mesh>
        <mesh castShadow><latheGeometry args={[grip, 32]} /><meshPhysicalMaterial color={BRAND.scene.wood} roughness={0.5} clearcoat={0.4} /></mesh>
      </group>
    </group>
  );
}

export function Jug() {
  const wall = useMemo(() => v2([[0.001, 0], [0.5, 0], [0.55, 0.06], [0.56, 0.5], [0.42, 1.05], [0.47, 1.32], [0.44, 1.32], [0.39, 1.05], [0.52, 0.5], [0.5, 0.1], [0.001, 0.08]]), []);
  const milk = useRef<Mesh>(null);
  useFrame(() => {
    if (milk.current) milk.current.position.y = 0.62 + (liveMilk.state.foam / 60) * 0.6;
  });
  return (
    <group>
      <mesh castShadow><latheGeometry args={[wall, 44]} /><meshStandardMaterial color="#cfcdca" metalness={1} roughness={0.24} side={2} /></mesh>
      <mesh ref={milk} rotation-x={-Math.PI / 2}><circleGeometry args={[0.4, 32]} /><meshStandardMaterial color="#f7efe2" roughness={0.4} /></mesh>
      <mesh position={[0.45, 1.3, 0]} rotation-z={-0.7}><coneGeometry args={[0.12, 0.3, 16]} /><Steel /></mesh>
      <mesh position={[-0.5, 0.72, 0]} rotation-z={Math.PI / 2}><torusGeometry args={[0.32, 0.05, 12, 28, Math.PI]} /><Steel /></mesh>
    </group>
  );
}

const BUBBLES = 26;
/** The jug at the steam wand, with a slice left out of the wall so you can watch the milk turn and the foam grow. */
function Pitcher() {
  const wall = useMemo(() => v2([[0.001, 0], [0.5, 0], [0.56, 0.06], [0.57, 0.5], [0.44, 1.08], [0.48, 1.36], [0.45, 1.36], [0.4, 1.08], [0.53, 0.5], [0.5, 0.1], [0.001, 0.08]]), []);
  const milk = useRef<Mesh>(null);
  const foam = useRef<Mesh>(null);
  const bubbles = useRef<InstancedMesh>(null);
  const d = useMemo(() => new Object3D(), []);
  useFrame(({ clock }) => {
    if (!milk.current || !foam.current || !bubbles.current) return;
    const thick = 0.02 + (liveMilk.state.foam / 60) * 0.42;
    milk.current.scale.y = 0.5;
    milk.current.position.y = 0.08 + 0.25;
    foam.current.scale.y = thick;
    foam.current.position.y = 0.58 + thick / 2;
    // Bubbles ride round with the whirlpool: big while air goes in, tiny once it is being polished.
    const swirl = liveMilk.wand === 'swirl';
    for (let i = 0; i < BUBBLES; i++) {
      const r = 0.12 + ((i * 0.618) % 1) * 0.28;
      const a = i * 2.4 + clock.elapsedTime * (swirl ? 6 : 2.5) * (1.3 - r);
      d.position.set(Math.cos(a) * r, 0.585 + thick, Math.sin(a) * r);
      d.scale.setScalar((swirl ? 0.016 : 0.045) * (0.6 + ((i * 7) % 5) * 0.16));
      d.updateMatrix();
      bubbles.current.setMatrixAt(i, d.matrix);
    }
    bubbles.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <group>
      <mesh castShadow><latheGeometry args={[wall, 60, Math.PI + 0.75, Math.PI * 2 - 1.5]} /><meshStandardMaterial color="#d8d5d0" metalness={0.85} roughness={0.28} side={2} /></mesh>
      <mesh ref={milk}><cylinderGeometry args={[0.5, 0.5, 1, 40]} /><meshStandardMaterial color="#f1e4cf" roughness={0.4} /></mesh>
      <mesh ref={foam}><cylinderGeometry args={[0.43, 0.49, 1, 40]} /><meshStandardMaterial color="#fffaf0" roughness={0.8} /></mesh>
      <instancedMesh ref={bubbles} args={[undefined, undefined, BUBBLES]} frustumCulled={false}><sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color="#ffffff" roughness={0.3} /></instancedMesh>
      <mesh position={[-0.52, 0.75, 0]} rotation-z={Math.PI / 2} castShadow><torusGeometry args={[0.33, 0.06, 14, 32, Math.PI]} /><Steel /></mesh>
    </group>
  );
}

/** The small steel cup that goes with South Indian coffee. */
export function Tumbler() {
  const wall = useMemo(() => v2([[0.001, 0], [0.3, 0], [0.32, 0.04], [0.37, 1.18], [0.44, 1.25], [0.35, 1.18], [0.3, 0.07], [0.001, 0.06]]), []);
  return <mesh castShadow><latheGeometry args={[wall, 40]} /><meshStandardMaterial color="#dedbd6" metalness={0.72} roughness={0.28} side={2} /></mesh>;
}

function Kettle() {
  const [neck, handle] = useMemo(() => [
    new CatmullRomCurve3([[1.45, -0.42, 0], [1.85, -0.38, 0], [2.08, 0, 0], [2.14, 0.42, 0], [2.36, 0.62, 0], [2.66, 0.44, 0], [2.74, 0.34, 0]].map(([x, y, z]) => new Vector3(x, y, z))),
    new CatmullRomCurve3([[0.62, 0.52, 0], [0.22, 0.6, 0], [0, 0.38, 0], [0, 0, 0], [0.02, -0.42, 0], [0.12, -0.52, 0]].map(([x, y, z]) => new Vector3(x, y, z))),
  ], []);
  const body = useMemo(() => v2([[0.001, -0.62], [0.66, -0.62], [0.71, -0.56], [0.69, -0.35], [0.5, 0.42], [0.46, 0.5], [0.001, 0.5]]), []);
  const enamel = <meshPhysicalMaterial color="#2f4f4a" roughness={0.32} clearcoat={0.7} />;
  return (
    <group>
      <mesh position-x={0.95} castShadow><latheGeometry args={[body, 56]} />{enamel}</mesh>
      <mesh position={[0.95, 0.53, 0]}><cylinderGeometry args={[0.36, 0.45, 0.09, 44]} /><meshStandardMaterial color="#c79a55" metalness={0.9} roughness={0.28} /></mesh>
      <mesh position={[0.95, 0.68, 0]} castShadow><sphereGeometry args={[0.1, 22, 16]} /><meshStandardMaterial color="#7d4524" roughness={0.5} /></mesh>
      <mesh castShadow><tubeGeometry args={[neck, 48, 0.058, 14]} />{enamel}</mesh>
      <mesh castShadow><tubeGeometry args={[handle, 44, 0.085, 14]} /><meshStandardMaterial color="#7d4524" roughness={0.5} /></mesh>
    </group>
  );
}

/** Each item is drawn with its grip at the origin and its spout towards +x. */
const ITEMS: Record<Exclude<Item, 'vessel' | 'portafilter'>, () => ReactNode> = {
  jug: () => <group position={[0.8, -0.75, 0]}><Jug /></group>,
  pitcher: () => <group position={[0.85, -0.75, 0]}><Pitcher /></group>,
  whisk: () => (
    <group position={[0.12, -0.15, 0]}>
      <mesh castShadow><cylinderGeometry args={[0.17, 0.14, 0.95, 20]} /><Black /></mesh>
      <mesh position-y={-1.15}><cylinderGeometry args={[0.025, 0.025, 1.5, 8]} /><Steel /></mesh>
      <mesh position-y={-1.9} rotation-x={Math.PI / 2}><torusGeometry args={[0.16, 0.035, 8, 24]} /><Steel /></mesh>
    </group>
  ),
  scoop: () => (
    <group>
      <mesh rotation-z={Math.PI / 2} position={[0.1, 0, 0]}><cylinderGeometry args={[0.07, 0.09, 0.9, 14]} /><Steel /></mesh>
      <mesh position={[0.95, 0, 0]} rotation={[Math.PI / 2, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.38, 0.3, 0.9, 28, 1, true, Math.PI / 2, Math.PI]} /><meshStandardMaterial color="#cfcdca" metalness={1} roughness={0.25} side={2} /></mesh>
    </group>
  ),
  // A gooseneck: the thin spout is what lets you aim the water.
  kettle: () => <Kettle />,
  bottle: () => (
    <group position={[0.15, -0.1, 0]}>
      <mesh castShadow><cylinderGeometry args={[0.26, 0.26, 1.3, 32]} /><meshPhysicalMaterial color="#8fa39b" roughness={0.12} clearcoat={1} transparent opacity={0.75} /></mesh>
      <mesh position-y={0.95}><cylinderGeometry args={[0.1, 0.24, 0.6, 28]} /><meshPhysicalMaterial color="#8fa39b" roughness={0.12} clearcoat={1} transparent opacity={0.75} /></mesh>
      <mesh position-y={0}><cylinderGeometry args={[0.265, 0.265, 0.6, 32, 1, true]} /><meshStandardMaterial color="#e6e0d5" roughness={0.9} /></mesh>
    </group>
  ),
  shot: () => (
    <group position={[0.5, -0.35, 0]}>
      <mesh position-y={-0.02}><cylinderGeometry args={[0.3, 0.27, 0.6, 28]} /><meshStandardMaterial color="#33160a" roughness={0.3} /></mesh>
      <mesh renderOrder={3}><cylinderGeometry args={[0.36, 0.31, 0.95, 32, 1, true]} /><Clear /></mesh>
    </group>
  ),
  spoon: () => (
    <group>
      <mesh rotation-z={Math.PI / 2} position={[0.4, 0, 0]}><cylinderGeometry args={[0.035, 0.045, 1.3, 12]} /><Steel /></mesh>
      <mesh position={[1.15, 0.02, 0]} scale={[0.32, 0.08, 0.22]}><sphereGeometry args={[1, 24, 14]} /><Steel /></mesh>
      <mesh position={[1.15, 0.1, 0]} scale={[0.28, 0.16, 0.2]}><sphereGeometry args={[1, 24, 14]} /><meshStandardMaterial color="#f9f1e4" roughness={0.7} /></mesh>
    </group>
  ),
  jar: () => (
    <group position={[0.55, -0.35, 0]}>
      <mesh position-y={-0.12}><cylinderGeometry args={[0.34, 0.33, 0.5, 28]} /><meshStandardMaterial color="#4a2a17" roughness={1} /></mesh>
      <mesh renderOrder={3}><cylinderGeometry args={[0.42, 0.38, 1.05, 32, 1, true]} /><Clear /></mesh>
    </group>
  ),
  paddle: () => (
    <group>
      <mesh position-y={-0.5} castShadow><cylinderGeometry args={[0.055, 0.055, 1.9, 12]} /><meshStandardMaterial color="#b98654" roughness={0.6} /></mesh>
      <mesh position-y={-1.5} scale={[0.17, 0.3, 0.05]}><sphereGeometry args={[1, 20, 14]} /><meshStandardMaterial color="#b98654" roughness={0.6} /></mesh>
    </group>
  ),
  disc: () => (
    <group>
      <mesh position-y={-0.6}><cylinderGeometry args={[0.04, 0.04, 1.3, 12]} /><Steel /></mesh>
      <mesh position-y={0}><sphereGeometry args={[0.11, 18, 14]} /><Steel /></mesh>
      <mesh position-y={-1.24} castShadow><cylinderGeometry args={[0.2, 0.5, 0.07, 36]} /><Steel /></mesh>
    </group>
  ),
  tumbler: () => <group position={[0.42, -0.5, 0]}><Tumbler /></group>,
  shaker: () => (
    <group position={[0.68, -0.25, 0]}>
      <mesh castShadow><cylinderGeometry args={[0.46, 0.36, 1.5, 36]} /><Steel rough={0.16} /></mesh>
      <mesh position-y={0.98} castShadow><cylinderGeometry args={[0.26, 0.46, 0.5, 36]} /><Steel rough={0.16} /></mesh>
      <mesh position-y={1.35} castShadow><cylinderGeometry args={[0.2, 0.22, 0.28, 28]} /><Steel rough={0.16} /></mesh>
    </group>
  ),
};

function Held() {
  const root = useRef<Group>(null);
  const filter = useRef<Group>(null);
  useFrame((_, dt) => {
    if (!root.current || !filter.current) return;
    const { item } = poseFor(stage.action, 1, 0);
    // The steaming pitcher hangs from the left hand, so it is turned to face the other way.
    const steaming = item === 'pitcher';
    const tilt = steaming ? 0 : hands.tilt;
    root.current.position.fromArray(steaming ? hands.left : hands.right);
    // From the palm to the middle of the closed fingers, where a handle sits.
    const [gx, gy] = turn([OPEN.has(item) ? 0.05 : 0.25, 0], tilt);
    root.current.position.x += steaming ? -gx : gx;
    root.current.position.y += gy;
    root.current.position.z += 0.1;
    root.current.rotation.z = -tilt;
    root.current.rotation.y = steaming ? Math.PI : 0;
    // Things grow into the hand rather than popping in.
    root.current.children.forEach((child) => {
      const size = child.scale.x + ((child.name === item ? 1 : 0.001) - child.scale.x) * (1 - Math.exp(-dt * 18));
      child.scale.setScalar(size);
      child.visible = size > 0.02;
    });

    // The portafilter hangs from its handle; on the mat it stays put while the tamper moves.
    const f = filter.current;
    f.visible = item === 'portafilter';
    if (stage.action === 'tamp') {
      const k = Math.min(1, stage.time / 0.5);
      f.position.set(SPOT.mat[0], 0.95 - k * 0.8, SPOT.mat[2]);
      f.rotation.y = 1.35;
    } else if (stage.action === 'lock') {
      f.position.set(hands.right[0] - 2, hands.right[1] - 0.4, hands.right[2] - 0.75);
      f.rotation.y = 1.15;
    } else {
      f.position.set(hands.right[0] + 1.85, hands.right[1] - 0.35, hands.right[2] - 0.75);
      f.rotation.y = -1.2;
    }
  });
  return (
    <group>
      <group ref={root}>
        {(Object.keys(ITEMS) as (keyof typeof ITEMS)[]).map((name) => (
          <group key={name} name={name} scale={0.001}>{ITEMS[name]()}</group>
        ))}
      </group>
      <group ref={filter} visible={false}><PortafilterModel /></group>
    </group>
  );
}

const STREAM = { water: '#cfdadd', tonic: '#cfdadd', milk: '#f5ecdc', art: '#f9f1e4', espresso: '#43200f', foam: '#f9f1e4' } as const;

const FALLING = 26;
/** The big bean breaks up, and the small ones arc into the hopper. */
export function FallingBeans() {
  const bean = useLab((s) => s.recipe.bean);
  const mesh = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const shape = useMemo(smallBean, []);
  useFrame(() => {
    if (!mesh.current) return;
    const on = stage.action === 'beans' && stage.time > 1.3;
    mesh.current.visible = on;
    if (!on) return;
    for (let i = 0; i < FALLING; i++) {
      const born = 1.35 + (i / FALLING) * 0.7;
      const age = stage.time - born;
      const wander = Math.sin(i * 12.9) * 0.3;
      const k = Math.min(1, Math.max(0, age / 0.75));
      // A high arc from the barrel into the hopper.
      dummy.position.set(BEAN.stop + (SPOT.grinder[0] - BEAN.stop) * k + wander, 0.95 + Math.cos(i * 4.1) * 0.5 * (1 - k) + 4.4 * k + 7 * k * (1 - k), BEAN.z + (SPOT.grinder[2] - BEAN.z) * k + Math.cos(i * 7.7) * 0.2);
      dummy.rotation.set(age * 9 + i, i, age * 7);
      dummy.scale.setScalar(age > 0 && k < 1 ? 0.17 : 0);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, FALLING]} visible={false} frustumCulled={false} castShadow>
      <primitive object={shape} attach="geometry" />
      <meshStandardMaterial color={BEANS[bean].colour} roughness={0.45} />
    </instancedMesh>
  );
}

/** Whatever is being poured, from the lip of the item to the surface of the drink. */
function Pour() {
  const mesh = useRef<Mesh>(null);
  const colour = useMemo(() => new Color(), []);
  useFrame(({ clock }) => {
    if (!mesh.current) return;
    const { drink } = useOrder.getState();
    const spec = GLASS[DRINKS[drink].vessel];
    const { pour } = poseFor(stage.action, spec.height, 0);
    const kind = stage.action as keyof typeof STREAM;
    const syrup = stage.action === 'pump' && stage.time > 0.45 && stage.time < 1.05;
    const on = syrup || (!!pour && kind in STREAM && kind !== 'foam' && stage.time > pour[0] && stage.time < pour[1]);
    mesh.current.visible = on;
    if (!on) return;
    const [ax, az] = kind === 'art' ? [artPour.spout[0] * 0.5, artPour.spout[1] * 0.5] : [0, 0];
    const [x, z] = [drinkSpot.x + ax, drinkSpot.z + az];
    const from = syrup ? 2.5 : kind === 'water' ? hands.right[1] + turn(LIPS.kettle, hands.tilt)[1] : hands.right[1] - 0.15;
    const to = Math.min(drinkSpot.y, from - 0.05);
    mesh.current.position.set(x, (from + to) / 2, z);
    const thin = (syrup ? 0.035 : 0.055) * (1 + Math.sin(clock.elapsedTime * 30) * 0.06);
    mesh.current.scale.set(thin, from - to, thin);
    const m = mesh.current.material as MeshStandardMaterial;
    m.color.copy(colour.set(syrup ? FLAVOURS[FLAVOUR_IDS[stage.target]!].colour : STREAM[kind as keyof typeof STREAM]));
  });
  return (
    <mesh ref={mesh} visible={false}><cylinderGeometry args={[1.2, 0.7, 1, 14]} /><meshStandardMaterial roughness={0.25} /></mesh>
  );
}
