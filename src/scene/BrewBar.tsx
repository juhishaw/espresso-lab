/**
 * The brew bar: a hand grinder, seven brewers and the cup. Nothing here keeps its own state.
 * Each part asks `progress('pour')`, `progress('steep')` and so on, and draws itself to match.
 */
import { RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type ReactNode, type RefObject } from 'react';
import { Color, Object3D, type Group, type InstancedMesh, type Mesh, type MeshStandardMaterial } from 'three';
import { BEANS } from '../model/beans';
import { clamp } from '../model/extraction';
import { METHODS, type MethodId, type SpiceId } from '../model/brew';
import { CORNER } from '../store/director';
import { DROP, live, progress, stepNow, useBrew } from '../store/useBrew';
import { Black, Clear, Steel, Tumbler, v2 } from './BarTools';
import { BENCH, CUP_RIM, LIPS, PLUNGE, POTS, turn } from './brewPoses';
import { smoothstep } from './layout';
import { hands } from './poses';
import { Wisp } from './Steam';

const COFFEE = '#2b1308';
const GROUNDS = '#4a2a17';
/** Not fully metallic, or it would only mirror the dark side of the room. */
const STEEL = { color: '#dedbd6', metalness: 0.72, roughness: 0.3 };

/** Share of a `serve` step's pour that has left the pot. */
const poured = (id: string) => {
  const p = progress(id);
  return p >= 1 ? 1 : clamp((p * 4.4 - 1.3) / 2, 0, 1);
};
const added = () => smoothstep(0.35, 0.68, progress('add'));
const acting = (act: string) => { const s = useBrew.getState(); return s.busy && stepNow(s)?.act === act; };
const past = (id: string) => { const s = useBrew.getState(); return s.step > METHODS[s.method].steps.findIndex((x) => x.id === id); };

export function BrewBar({ steam, calm }: { steam: string; calm: boolean }) {
  const active = useBrew((s) => s.active);
  const method = useBrew((s) => s.method);
  if (!active) return null;
  const Pot = { filter: FilterPot, moka: MokaPot, press: PressPot, chemex: ChemexPot, v60: V60Pot, aeropress: AeroPot, coldbrew: ColdPot }[method];
  return (
    <group position-x={CORNER.brew}>
      <mesh position={[2.7, 0.012, 1.1]} receiveShadow><cylinderGeometry args={[1.35, 1.35, 0.05, 56]} /><meshStandardMaterial color="#8a5a36" roughness={0.7} /></mesh>
      <Mill />
      <Carried key={method} method={method}><Pot /><Spices method={method} /></Carried>
      {method === 'moka' && <Stove />}
      {method === 'filter' ? <Davara /> : method === 'coldbrew' ? <IcedGlass /> : <Mug />}
      <BrewStream method={method} />
      <Wisp at={() => (method !== 'coldbrew' && (past('pour') || acting('pour')) ? 0.45 : 0)} position={[BENCH.pot[0], POTS[method].rim + POTS[method].up + 1.1, BENCH.pot[2]]} size={[1.8, 2.8]} color={steam} calm={calm} />
      <Wisp at={() => (method !== 'coldbrew' && useBrew.getState().result ? 0.6 : 0)} position={[BENCH.cup[0], CUP_RIM(method) + 1.2, BENCH.cup[2]]} size={[1.6, 2.6]} color={steam} calm={calm} />
    </group>
  );
}

/** A column of liquid or grounds whose height is looked up every frame. */
function Fill({ from = 0, top, bottom = top, height, colour, to, mix, rough = 0.25 }: { from?: number | (() => number); top: number; bottom?: number; height: () => number; colour: string; to?: string; mix?: () => number; rough?: number }) {
  const mesh = useRef<Mesh>(null);
  const [a, b] = useMemo(() => [new Color(colour), new Color(to ?? colour)], [colour, to]);
  useFrame(() => {
    if (!mesh.current) return;
    const h = height();
    mesh.current.visible = h > 0.01;
    mesh.current.scale.y = Math.max(h, 0.01);
    mesh.current.position.y = (typeof from === 'number' ? from : from()) + h / 2;
    if (mix) (mesh.current.material as MeshStandardMaterial).color.lerpColors(a, b, clamp(mix(), 0, 1));
  });
  return <mesh ref={mesh} visible={false}><cylinderGeometry args={[top, bottom, 1, 44]} /><meshStandardMaterial color={colour} roughness={rough} /></mesh>;
}

const FLYING = 90;
/** A hand grinder with a glass hopper and a glass jar, so you can watch the beans go down and the coffee pile up. */
function Mill() {
  const bean = useBrew((s) => METHODS[s.method].bean);
  const root = useRef<Group>(null);
  const crank = useRef<Group>(null);
  const beans = useRef<InstancedMesh>(null);
  const bits = useRef<InstancedMesh>(null);
  const d = useMemo(() => new Object3D(), []);
  const angle = useRef(0.6);
  const park = useRef(BENCH.mill[0]);
  const ground = () => progress('grind') * (1 - added());
  const spots = useMemo(
    () => Array.from({ length: 170 }, (_, i) => {
      const r = (n: number) => Math.abs(Math.sin(i * 91.7 + n * 47.3) * 43758.5453) % 1;
      const y = i / 170;
      const reach = (0.2 + 0.45 * y) * Math.sqrt(r(1));
      return { x: Math.cos(r(2) * 6.28) * reach, y, z: Math.sin(r(2) * 6.28) * reach, a: r(3) * 6.28, b: r(4) * 6.28 };
    }),
    [],
  );
  useFrame(({ clock }, dt) => {
    if (!root.current || !crank.current || !beans.current || !bits.current) return;
    const on = acting('grind') && live.flowing;
    const [x, , z] = BENCH.mill;
    // The crank goes where the hand takes it.
    if (acting('grind') && live.time > 0.9) angle.current = Math.atan2(-(hands.right[2] - z), hands.right[0] - CORNER.brew - x);
    crank.current.rotation.y = angle.current;
    // Once its work is done it steps aside, so nothing stands in front of the pour.
    const home = useBrew.getState().step > 0 ? -2 : x;
    park.current += (home - park.current) * (1 - Math.exp(-dt * 5));
    root.current.position.x = park.current + (on ? Math.sin(clock.elapsedTime * 47) * 0.006 : 0);

    const left = 1 - progress('grind');
    spots.forEach((s, i) => {
      const y = s.y * left;
      // Beans near the burrs get dragged round, and the ring closes in as they sink.
      const spin = on ? clock.elapsedTime * 1.6 * (1 - s.y) : 0;
      const squeeze = (0.2 + 0.45 * y) / (0.2 + 0.45 * s.y);
      d.position.set((s.x * Math.cos(spin) - s.z * Math.sin(spin)) * squeeze, 2.02 + y * 0.68 + (on ? Math.sin(clock.elapsedTime * 31 + i) * 0.012 : 0), (s.x * Math.sin(spin) + s.z * Math.cos(spin)) * squeeze);
      d.rotation.set(s.a + spin, s.b, s.a);
      d.scale.set(0.1, 0.06, 0.07).multiplyScalar(left > 0.02 && i / 170 < left * 1.3 ? 1 : 0);
      d.updateMatrix();
      beans.current!.setMatrixAt(i, d.matrix);
    });
    beans.current.instanceMatrix.needsUpdate = true;

    bits.current.visible = on;
    if (on) {
      const size = 0.011 + useBrew.getState().grade * 0.006;
      const pile = 0.1 + ground() * 0.6;
      for (let i = 0; i < FLYING; i++) {
        const t = (clock.elapsedTime * 2.6 + Math.abs(Math.sin(i * 78.2) * 437.5)) % 1;
        const a = i * 2.4 + Math.sin(i * 12.9) * 9;
        const y = 1.2 - 1.3 * t * t;
        d.position.set(Math.cos(a) * (0.1 + 0.16 * t), y, Math.sin(a) * (0.1 + 0.16 * t));
        d.rotation.set(i, t * 9, i * 2);
        d.scale.setScalar(y > pile ? size * (0.7 + ((i * 7) % 5) * 0.15) : 0);
        d.updateMatrix();
        bits.current.setMatrixAt(i, d.matrix);
      }
      bits.current.instanceMatrix.needsUpdate = true;
    }
  });
  const hopper = useMemo(() => v2([[0.2, 0], [0.3, 0.02], [0.68, 0.5], [0.72, 0.85]]), []);
  const body = useMemo(() => v2([[0.001, 0], [0.56, 0], [0.58, 0.05], [0.5, 0.16], [0.42, 0.45], [0.36, 0.66], [0.3, 0.75], [0.001, 0.75]]), []);
  return (
    <group ref={root} position={BENCH.mill}>
      <Fill from={0.09} top={0.46} height={() => ground() * 0.52} colour={GROUNDS} rough={1} />
      <Heap height={() => 0.09 + ground() * 0.52} size={() => (ground() > 0.02 ? 1 : 0)} />
      <mesh position-y={0.04}><cylinderGeometry args={[0.56, 0.56, 0.08, 44]} /><meshStandardMaterial color="#b9793f" roughness={0.6} /></mesh>
      <mesh position-y={0.6} renderOrder={3}><cylinderGeometry args={[0.53, 0.53, 1.08, 48, 1, true]} /><Clear /></mesh>
      <mesh position-y={1.16} castShadow><latheGeometry args={[body, 48]} /><meshStandardMaterial color="#c79a55" metalness={1} roughness={0.28} /></mesh>
      <instancedMesh ref={beans} args={[undefined, undefined, 170]} frustumCulled={false} castShadow><sphereGeometry args={[1, 12, 9]} /><meshStandardMaterial color={BEANS[bean].colour} roughness={0.4} /></instancedMesh>
      <instancedMesh ref={bits} args={[undefined, undefined, FLYING]} frustumCulled={false} visible={false}><dodecahedronGeometry args={[1, 0]} /><meshStandardMaterial color={GROUNDS} roughness={1} /></instancedMesh>
      <mesh position-y={1.92} renderOrder={4}><latheGeometry args={[hopper, 48]} /><Clear /></mesh>
      <mesh position-y={2.77} rotation-x={Math.PI / 2}><torusGeometry args={[0.72, 0.025, 10, 48]} /><meshStandardMaterial color="#c79a55" metalness={1} roughness={0.28} /></mesh>
      <mesh position-y={2.3}><cylinderGeometry args={[0.035, 0.035, 0.85, 12]} /><Steel /></mesh>
      <group ref={crank} position-y={2.74}>
        <mesh position-x={0.4} castShadow><boxGeometry args={[0.95, 0.05, 0.1]} /><Steel /></mesh>
        <mesh position={[0.82, 0.14, 0]}><cylinderGeometry args={[0.03, 0.03, 0.28, 10]} /><Steel /></mesh>
        <mesh position={[0.82, 0.32, 0]} castShadow><sphereGeometry args={[0.15, 24, 18]} /><meshPhysicalMaterial color="#7d4524" roughness={0.4} clearcoat={0.6} /></mesh>
      </group>
    </group>
  );
}

/** The little cone on top of a pile. */
function Heap({ height, size, radius = 0.46 }: { height: () => number; size: () => number; radius?: number }) {
  const mesh = useRef<Mesh>(null);
  useFrame(() => {
    if (!mesh.current) return;
    mesh.current.position.y = height() + 0.07;
    mesh.current.visible = size() > 0;
  });
  return <mesh ref={mesh} visible={false}><coneGeometry args={[radius, 0.14, 36]} /><meshStandardMaterial color={GROUNDS} roughness={1} /></mesh>;
}

/** The brewer stands on the bar until it is picked up to pour, then it follows the hand. */
function Carried({ method, children }: { method: MethodId; children: ReactNode }) {
  const root = useRef<Group>(null);
  const { grip, up } = POTS[method];
  useFrame((_, dt) => {
    if (!root.current) return;
    const held = acting('serve') && live.time > 0.5 && live.time < 3.85;
    const tilt = held ? hands.tilt : 0;
    const [dx, dy] = turn(grip, tilt);
    const [x, y, z] = held ? [hands.right[0] - CORNER.brew - dx, hands.right[1] - dy, hands.right[2]] : [BENCH.pot[0], up, BENCH.pot[2]];
    const k = 1 - Math.exp(-dt * 24);
    const p = root.current.position;
    p.set(p.x + (x - p.x) * k, p.y + (y - p.y) * k, p.z + (z + (held ? 0.1 : 0) - p.z) * k);
    root.current.rotation.z = -tilt;
  });
  return <group ref={root} position={[BENCH.pot[0], up, BENCH.pot[2]]}>{children}</group>;
}

const Handle = ({ x, y, size }: { x: number; y: number; size: number }) => (
  <mesh position={[x, y, 0]} rotation-z={Math.PI / 2} castShadow><torusGeometry args={[size, 0.075, 12, 30, Math.PI]} /><Black /></mesh>
);

/** French press. The filter rides on the plunger, under the barista's palm. */
function PressPot() {
  const plunger = useRef<Group>(null);
  const depth = () => (0.14 + added() * 0.14 + progress('pour') * 1.55) * (1 - 0.93 * poured('serve'));
  useFrame(() => {
    if (!plunger.current) return;
    const s = useBrew.getState();
    const on = past('stir') || s.step >= METHODS.press.steps.length;
    plunger.current.visible = on;
    const share = smoothstep(0.17, 0.87, progress('press'));
    plunger.current.position.y = PLUNGE.press.up + (PLUNGE.press.down - PLUNGE.press.up) * share;
  });
  const glass = useMemo(() => v2([[0.001, 0.1], [0.68, 0.1], [0.74, 0.16], [0.74, 2.5]]), []);
  return (
    <group>
      <Fill from={0.12} top={0.7} height={() => (added() > 0 ? depth() : 0)} colour="#8a5b35" to={COFFEE} mix={() => 0.25 + progress('steep')} />
      {/* A crust of floating coffee, until it is stirred */}
      <Fill from={() => 0.12 + depth() - 0.02} top={0.69} height={() => (progress('pour') > 0.05 && !past('stir') ? 0.12 * (1 - progress('stir') * 0.8) : 0)} colour="#6b4022" rough={1} />
      <Fill from={0.12} top={0.71} height={() => (added() > 0 ? 0.2 * added() : 0)} colour={GROUNDS} rough={1} />
      <mesh renderOrder={3}><latheGeometry args={[glass, 56]} /><Clear /></mesh>
      {[0.12, 0.95, 2.3].map((y) => <mesh key={y} position-y={y} castShadow><cylinderGeometry args={[0.78, 0.78, 0.09, 48, 1, true]} /><meshStandardMaterial {...STEEL} side={2} /></mesh>)}
      {[0.6, 2.2, 3.9, 5.4].map((a) => <mesh key={a} position={[Math.cos(a) * 0.78, 1.2, Math.sin(a) * 0.78]}><boxGeometry args={[0.05, 2.3, 0.05]} /><Steel /></mesh>)}
      <mesh position={[0.82, 2.4, 0]} rotation-z={-0.8}><coneGeometry args={[0.16, 0.36, 18]} /><Steel /></mesh>
      <Handle x={-0.8} y={1.3} size={0.62} />
      <group ref={plunger} visible={false}>
        <mesh castShadow><cylinderGeometry args={[0.7, 0.7, 0.07, 44]} /><Steel /></mesh>
        <mesh position-y={PLUNGE.press.rod / 2}><cylinderGeometry args={[0.035, 0.035, PLUNGE.press.rod, 12]} /><Steel /></mesh>
        <mesh position-y={PLUNGE.press.rod} castShadow><sphereGeometry args={[0.17, 24, 18]} /><Black /></mesh>
        <PressLid plunger={plunger} />
      </group>
    </group>
  );
}
/** Stays on the rim while the plunger slides through it. */
function PressLid({ plunger }: { plunger: RefObject<Group | null> }) {
  const lid = useRef<Mesh>(null);
  useFrame(() => {
    if (lid.current && plunger.current) lid.current.position.y = 2.56 - plunger.current.position.y;
  });
  return <mesh ref={lid} castShadow><cylinderGeometry args={[0.3, 0.8, 0.2, 48]} /><Steel /></mesh>;
}

/** Water poured so far, as a share of the whole recipe, for the two paper cones. */
const water = (bloom: number, total: number) => (progress('bloom') * bloom + Math.max(0, progress('pour') * total - (past('bloom') ? bloom : 0))) / total;
/** What has made it through the paper. */
const through = () => (past('drain') ? 1 : clamp(0.05 * progress('rest') + 0.5 * Math.max(0, progress('pour') - 0.2) + 0.55 * progress('drain'), 0, 1));
/** The paper or filter leaves with the grounds before the coffee is poured. */
const filtering = () => !acting('serve') && !past('serve');
/** Height of the slurry in a cone, over the dry bed. */
const slurry = (share: number) => (share > 0 ? 0.62 + 0.55 * clamp(share * 2.4, 0, 1) * (1 - 0.95 * progress('drain')) * (past('drain') ? 0 : 1) : 0);

/** Chemex: coffee drains from the paper above into the glass below. */
function ChemexPot() {
  const paper = useRef<Group>(null);
  useFrame(() => { if (paper.current) paper.current.visible = progress('rinse') > 0 && filtering(); });
  const glass = useMemo(() => v2([[0.001, 0.05], [0.86, 0.05], [0.98, 0.16], [0.95, 0.6], [0.36, 1.62], [0.32, 1.8], [0.4, 2], [1.02, 3.15]]), []);
  const sheet = useMemo(() => v2([[0.03, 1.72], [0.98, 3.24]]), []);
  return (
    <group>
      <Fill from={0.08} top={0.66} bottom={0.92} height={() => through() * (1 - poured('serve'))} colour="#5a2610" />
      <mesh renderOrder={3}><latheGeometry args={[glass, 60]} /><Clear /></mesh>
      <group ref={paper} visible={false}>
        <mesh castShadow><latheGeometry args={[sheet, 40]} /><meshStandardMaterial color="#f7f1e6" roughness={0.95} side={2} transparent opacity={0.82} /></mesh>
        <Cone height={() => added() * 0.62} colour={GROUNDS} rough={1} />
        <Cone height={() => slurry(water(60, 500))} colour="#5b351d" rough={0.35} />
      </group>
      <mesh position-y={1.76} castShadow><cylinderGeometry args={[0.5, 0.5, 0.56, 40]} /><meshStandardMaterial color="#b9793f" roughness={0.6} /></mesh>
      <mesh position={[0, 1.76, 0.52]}><sphereGeometry args={[0.1, 18, 14]} /><meshStandardMaterial color="#8a5a36" roughness={0.7} /></mesh>
    </group>
  );
}
/** Fills a paper cone from its point upwards. */
function Cone({ height, colour, rough, base = 1.78 }: { base?: number; height: () => number; colour: string; rough: number }) {
  const mesh = useRef<Mesh>(null);
  useFrame(() => {
    if (!mesh.current) return;
    const h = height();
    mesh.current.visible = h > 0.02;
    mesh.current.scale.setScalar(Math.max(h, 0.01));
    mesh.current.position.y = base + h / 2;
  });
  return <mesh ref={mesh} visible={false}><cylinderGeometry args={[0.6, 0.03, 1, 40]} /><meshStandardMaterial color={colour} roughness={rough} /></mesh>;
}

/** The glass jug that the V60 and the AeroPress stand on. */
function Server({ level }: { level: () => number }) {
  const glass = useMemo(() => v2([[0.001, 0.05], [0.7, 0.05], [0.8, 0.14], [0.82, 0.8], [0.7, 1.2], [0.74, 1.32]]), []);
  return (
    <>
      <Fill from={0.08} top={0.76} bottom={0.74} height={() => level() * 0.78 * (1 - poured('serve'))} colour="#4a1f0d" />
      <mesh renderOrder={3}><latheGeometry args={[glass, 56]} /><Clear /></mesh>
      <mesh position-y={1.22} castShadow><cylinderGeometry args={[0.74, 0.74, 0.12, 48, 1, true]} /><meshStandardMaterial color="#b9793f" roughness={0.6} side={2} /></mesh>
    </>
  );
}

/** V60: a ribbed cone on a jug. A slice is left out of the ceramic so you can see the bed. */
function V60Pot() {
  const cone = useRef<Group>(null);
  const paper = useRef<Mesh>(null);
  useFrame(() => {
    if (cone.current) cone.current.visible = filtering();
    if (paper.current) paper.current.visible = progress('rinse') > 0;
  });
  const wall = useMemo(() => v2([[0.16, 1.42], [0.2, 1.42], [1.08, 2.85], [1.02, 2.87], [0.14, 1.5]]), []);
  const sheet = useMemo(() => v2([[0.03, 1.46], [0.98, 2.94]]), []);
  const glaze = <meshPhysicalMaterial color="#f5ece0" roughness={0.25} clearcoat={0.8} side={2} />;
  return (
    <group>
      <Server level={through} />
      <group ref={cone}>
        <mesh castShadow><latheGeometry args={[wall, 56, ...CUT]} />{glaze}</mesh>
        <mesh position-y={1.37} castShadow><cylinderGeometry args={[0.92, 0.92, 0.08, 52]} />{glaze}</mesh>
        <mesh position={[-1.02, 2.1, 0]} rotation-z={Math.PI / 2} castShadow><torusGeometry args={[0.3, 0.075, 12, 28, Math.PI]} />{glaze}</mesh>
        <mesh ref={paper} visible={false}><latheGeometry args={[sheet, 40]} /><meshStandardMaterial color="#fbf6ec" roughness={0.95} side={2} transparent opacity={0.72} /></mesh>
        <Cone base={1.5} height={() => added() * 0.62} colour={GROUNDS} rough={1} />
        <Cone base={1.5} height={() => slurry(water(45, 320))} colour="#5b351d" rough={0.35} />
      </group>
    </group>
  );
}

/** AeroPress: he stands on the plunger, and air pushes the coffee through into the jug. */
function AeroPot() {
  const tube = useRef<Group>(null);
  const plunger = useRef<Group>(null);
  const { up, down, rod } = PLUNGE.aeropress;
  const pushed = () => smoothstep(0.17, 0.87, progress('press'));
  const seal = () => up + (down - up) * pushed();
  useFrame(() => {
    if (tube.current) tube.current.visible = filtering();
    if (!plunger.current) return;
    plunger.current.visible = past('stir');
    plunger.current.position.y = seal();
  });
  const smoke = <meshPhysicalMaterial color="#8d7f74" roughness={0.12} transparent opacity={0.34} side={2} />;
  return (
    <group>
      <Server level={pushed} />
      <group ref={tube}>
        <mesh position-y={2.25} renderOrder={4}><cylinderGeometry args={[0.5, 0.5, 1.6, 48, 1, true]} />{smoke}</mesh>
        {[1.42, 3.03].map((y) => <mesh key={y} position-y={y} castShadow><cylinderGeometry args={[y < 2 ? 0.88 : 0.68, y < 2 ? 0.88 : 0.68, 0.09, 6]} /><meshStandardMaterial color="#57483d" roughness={0.5} /></mesh>)}
        <Fill from={1.48} top={0.465} height={() => added() * 0.24} colour={GROUNDS} rough={1} />
        <Fill from={1.7} top={0.465} height={() => Math.max(0, Math.min(progress('pour') * 0.98, past('stir') ? seal() - 1.72 : 2) * (1 - 0.98 * pushed()))} colour="#8a5b35" to={COFFEE} mix={() => 0.3 + progress('steep')} />
        <group ref={plunger} visible={false}>
          <mesh castShadow><cylinderGeometry args={[0.47, 0.47, 0.2, 40]} /><Black /></mesh>
          <mesh position-y={rod / 2}><cylinderGeometry args={[0.4, 0.4, rod, 40, 1, true]} />{smoke}</mesh>
          <mesh position-y={rod} castShadow><cylinderGeometry args={[0.6, 0.6, 0.12, 44]} /><meshStandardMaterial color="#57483d" roughness={0.5} /></mesh>
        </group>
      </group>
    </group>
  );
}

/** Cold brew: a jug with a mesh basket. It darkens through the night while the moon goes by. */
function ColdPot() {
  const moon = useRef<Group>(null);
  const glass = useMemo(() => v2([[0.001, 0.05], [0.72, 0.05], [0.8, 0.14], [0.8, 2.3], [0.74, 2.6], [0.8, 2.75]]), []);
  const deep = () => clamp(progress('steep'), 0, 1);
  useFrame(() => {
    if (!moon.current) return;
    const k = deep();
    moon.current.visible = acting('wait');
    moon.current.position.set(-2.2 + 4.4 * k, 3.3 + Math.sin(Math.PI * k) * 1.1, -1);
  });
  return (
    <group>
      <Fill from={0.1} top={0.75} bottom={0.74} height={() => progress('pour') * 2.05 * (1 - 0.72 * poured('serve'))} colour="#c08e58" to="#2e1207" mix={() => 0.1 + deep()} rough={0.1} />
      <mesh position-y={1.55}><cylinderGeometry args={[0.38, 0.38, 2.1, 36, 26, true]} /><meshStandardMaterial color="#cbb089" metalness={0.6} roughness={0.35} wireframe /></mesh>
      <Fill from={0.52} top={0.36} height={() => added() * 1.35} colour={GROUNDS} rough={1} />
      <mesh renderOrder={3}><latheGeometry args={[glass, 56]} /><Clear /></mesh>
      <mesh position={[0.86, 2.66, 0]} rotation-z={-0.8}><coneGeometry args={[0.14, 0.32, 18]} /><Clear /></mesh>
      <Handle x={-0.78} y={1.5} size={0.6} />
      <group ref={moon} visible={false}>
        <mesh><sphereGeometry args={[0.42, 32, 24]} /><meshStandardMaterial color="#f0c36a" emissive="#e8a53c" emissiveIntensity={0.6} roughness={0.9} /></mesh>
      </group>
    </group>
  );
}

/** A tall glass with ice, for cold brew. */
function IcedGlass() {
  const wall = useMemo(() => v2([[0.001, 0.05], [0.44, 0.05], [0.48, 0.1], [0.58, 1.6]]), []);
  return (
    <group position={BENCH.cup}>
      <Fill from={0.1} top={0.53} bottom={0.46} height={() => poured('serve') * 1.2} colour="#3a170a" rough={0.1} />
      {([[-0.16, 0.32, 0.1, 0.4], [0.18, 0.62, -0.06, 1.1], [-0.1, 0.95, -0.12, 0.2], [0.14, 1.25, 0.12, 0.8]] as const).map(([x, y, z, a]) => (
        <RoundedBox key={y} args={[0.38, 0.38, 0.38]} radius={0.06} position={[x, y, z]} rotation={[a * 0.4, a, 0.2]}><meshPhysicalMaterial color="#f3fbff" roughness={0.08} transparent opacity={0.55} /></RoundedBox>
      ))}
      <Garnish y={1.46} />
      <mesh renderOrder={3}><latheGeometry args={[wall, 48]} /><Clear /></mesh>
    </group>
  );
}

/** A slice is left out of the metal pots so you can see what goes on inside. */
const CUT = [0.62, Math.PI * 2 - 1.24] as const;

/** The floor is left whole, so what stands on it has something to stand on. */
const Floor = ({ r, y = 0.035 }: { r: number; y?: number }) => <mesh position-y={y} receiveShadow><cylinderGeometry args={[r, r, 0.07, 48]} /><meshStandardMaterial {...STEEL} /></mesh>;

/** South Indian filter: water sinks through the top cup and decoction collects below. */
function FilterPot() {
  const top = useRef<Group>(null);
  const lid = useRef<Group>(null);
  useFrame(() => {
    if (top.current) top.current.visible = !acting('serve') && !past('decoction');
    if (lid.current) lid.current.visible = (acting('wait') && live.time > 0.4) || past('drip');
  });
  const cup = useMemo(() => v2([[0.6, 0], [0.62, 0.04], [0.62, 1.2], [0.67, 1.24], [0.58, 1.2], [0.58, 0.07]]), []);
  const dripped = () => clamp(progress('drip'), 0, 1);
  return (
    <group>
      <Fill from={0.07} top={0.565} height={() => dripped() * 0.72 * (1 - 0.95 * poured('decoction'))} colour={COFFEE} />
      <Floor r={0.61} />
      <mesh castShadow receiveShadow><latheGeometry args={[cup, 56, ...CUT]} /><meshStandardMaterial {...STEEL} side={2} /></mesh>
      <group ref={top} position-y={1.26}>
        <Fill from={0.07} top={0.565} height={() => added() * (0.5 - 0.1 * progress('disc'))} colour={GROUNDS} rough={1} />
        <Fill from={0.47} top={0.56} height={() => (past('disc') ? progress('pour') * 0.5 * (1 - dripped()) : 0)} colour="#6b3a1c" />
        <Floor r={0.61} />
        <mesh castShadow><latheGeometry args={[cup, 56, ...CUT]} /><meshStandardMaterial {...STEEL} side={2} /></mesh>
        <group ref={lid} position-y={1.28}>
          <mesh castShadow><cylinderGeometry args={[0.6, 0.69, 0.1, 48]} /><Steel /></mesh>
          <mesh position-y={0.13}><sphereGeometry args={[0.1, 18, 14]} /><Steel /></mesh>
        </group>
      </group>
      <Drip />
    </group>
  );
}
/** Decoction falling from the holes. */
function Drip() {
  const mesh = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (!mesh.current) return;
    const t = (clock.elapsedTime * 2.3) % 1;
    mesh.current.visible = acting('wait') && live.flowing;
    mesh.current.position.set(Math.sin(Math.floor(clock.elapsedTime * 2.3) * 2.4) * 0.2, 1.2 - t * t * 0.9, 0.2);
  });
  return <mesh ref={mesh} visible={false}><sphereGeometry args={[0.04, 12, 10]} /><meshStandardMaterial color={COFFEE} roughness={0.2} /></mesh>;
}

/** Moka pot: eight-sided, in two halves. Water leaves the base as coffee fills the top. */
function MokaPot() {
  const top = useRef<Group>(null);
  const lid = useRef<Group>(null);
  const risen = () => clamp(progress('heat'), 0, 1.3);
  useFrame((_, dt) => {
    if (!top.current || !lid.current) return;
    const p = progress('assemble');
    const there = smoothstep(0.27, 0.6, p);
    const lift = Math.sin(Math.PI * there);
    top.current.position.set(3.9 * (1 - there), -0.35 + 1.5 * there + lift * 1.1, 0);
    top.current.rotation.y = -1.2 * (1 - smoothstep(0.58, 0.8, p));
    // Open on the stove, so you can watch it rise.
    const open = acting('heat') ? 1.75 : 0;
    lid.current.rotation.z += (open - lid.current.rotation.z) * Math.min(1, dt * 6);
  });
  const base = useMemo(() => v2([[0.001, 0], [0.78, 0], [0.82, 0.06], [0.62, 0.98], [0.66, 1.12], [0.6, 1.12], [0.56, 0.96], [0.74, 0.1], [0.001, 0.08]]), []);
  const jug = useMemo(() => v2([[0.001, 0.02], [0.6, 0], [0.66, 0.08], [0.58, 0.2], [0.78, 1.1], [0.73, 1.1], [0.52, 0.24], [0.001, 0.2]]), []);
  const metal = <meshStandardMaterial color="#cfd1d6" metalness={0.75} roughness={0.32} side={2} flatShading />;
  return (
    <group>
      <Fill from={0.1} top={0.6} bottom={0.7} height={() => progress('pour') * 0.55 * (1 - 0.85 * clamp(risen(), 0, 1))} colour="#a9c6cc" rough={0.1} />
      <mesh castShadow receiveShadow><latheGeometry args={[base, 8, ...CUT]} />{metal}</mesh>
      <mesh position-y={0.04}><cylinderGeometry args={[0.8, 0.78, 0.08, 8]} />{metal}</mesh>
      <Fill from={0.8} top={0.5} height={() => added() * 0.24} colour={GROUNDS} rough={1} />
      <group ref={top}>
        <Fill from={0.2} top={0.66} bottom={0.52} height={() => risen() * 0.62 * (1 - 0.95 * poured('serve'))} colour={COFFEE} />
        <mesh position-y={0.55}><cylinderGeometry args={[0.07, 0.12, 0.8, 16]} /><Steel /></mesh>
        <mesh castShadow><latheGeometry args={[jug, 8, ...CUT]} />{metal}</mesh>
        <mesh position={[0.8, 1.02, 0]} rotation-z={-0.8}><coneGeometry args={[0.15, 0.4, 4]} /><Steel /></mesh>
        <RoundedBox args={[0.16, 0.95, 0.2]} radius={0.05} position={[-1.2, 0.62, 0]} rotation-z={0.16} castShadow><Black /></RoundedBox>
        <mesh position={[-0.95, 1.06, 0]}><boxGeometry args={[0.6, 0.12, 0.18]} /><Black /></mesh>
        <group ref={lid} position={[-0.72, 1.12, 0]}>
          <mesh position-x={0.74} castShadow><cylinderGeometry args={[0.28, 0.8, 0.16, 8]} />{metal}</mesh>
          <mesh position={[0.74, 0.16, 0]}><sphereGeometry args={[0.11, 18, 14]} /><Black /></mesh>
        </group>
      </group>
    </group>
  );
}

/** Where dropped spices come to rest in each pot. */
const REST_Y: Record<MethodId, () => number> = {
  moka: () => 1.08,
  filter: () => 1.9,
  chemex: () => 2.46,
  v60: () => 2.18,
  aeropress: () => 1.74 + (past('pour') || acting('pour') ? clamp(progress('pour'), 0, 1) * 0.9 : 0) * (1 - smoothstep(0.17, 0.87, progress('press'))),
  coldbrew: () => 0.45 + clamp(progress('pour'), 0, 1.2) * 1.75 * (1 - 0.72 * poured('serve')),
  // They float, then the plunger takes them down with it.
  press: () => Math.min(0.36 + progress('pour') * 1.55, PLUNGE.press.up - 0.12 - (PLUNGE.press.up - PLUNGE.press.down) * smoothstep(0.17, 0.87, progress('press'))),
};
/** Brewed through paper, which goes in the bin with whatever is in it. */
const PAPER = { chemex: 1, v60: 1, aeropress: 1 };
function Spices({ method }: { method: MethodId }) {
  const spices = useBrew((s) => s.spices);
  const root = useRef<Group>(null);
  useFrame(() => {
    if (!root.current) return;
    const falling = acting('spice') ? spices.length - 1 : -1;
    // Paper and the top cup leave with whatever is in them.
    root.current.visible = !((method in PAPER && !filtering()) || (method === 'filter' && (acting('serve') || past('decoction'))));
    root.current.children.forEach((g, i) => {
      const rest = REST_Y[method]() + 0.05;
      const t = live.time - DROP;
      const from = POTS[method].rim + 1.1;
      g.visible = i !== falling || t > 0;
      g.position.y = i === falling ? Math.max(rest, from - 7 * t * t) : rest;
      const spin = i === falling && g.position.y > rest ? t * 7 : 0;
      g.rotation.set(spin, i * 1.9 + spin, spin * 0.6);
    });
  });
  return (
    <group ref={root}>
      {spices.map((id, i) => <group key={id} position-x={i ? 0.2 : -0.17}><group position-z={i ? -0.08 : 0.14}><SpiceModel id={id} /></group></group>)}
    </group>
  );
}
function SpiceModel({ id }: { id: SpiceId }) {
  if (id === 'cinnamon')
    return (
      <group rotation={[0, 0.5, Math.PI / 2]}>
        {[-0.055, 0.055].map((z) => <mesh key={z} position-z={z} castShadow><cylinderGeometry args={[0.06, 0.06, 0.62, 16, 1, true]} /><meshStandardMaterial color="#a5592c" roughness={0.8} side={2} /></mesh>)}
      </group>
    );
  if (id === 'anise')
    return (
      <group>
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2;
          return (
            <group key={i} rotation-y={a}>
              <mesh position-x={0.14} scale={[0.13, 0.04, 0.05]} castShadow><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color="#7a3d1c" roughness={0.7} /></mesh>
              <mesh position={[0.15, 0.035, 0]} scale={[0.035, 0.02, 0.025]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#d08a45" roughness={0.25} /></mesh>
            </group>
          );
        })}
      </group>
    );
  if (id === 'cardamom')
    return <group>{[[-0.1, 0.04, 0.6], [0.09, -0.07, 2.1], [0.03, 0.12, 1.2]].map(([x, z, a]) => <mesh key={a} position={[x!, 0, z!]} rotation-y={a} scale={[0.12, 0.055, 0.06]} castShadow><sphereGeometry args={[1, 6, 10]} /><meshStandardMaterial color="#9fb26b" roughness={0.7} flatShading /></mesh>)}</group>;
  return <mesh rotation-x={Math.PI / 2} castShadow><torusGeometry args={[0.17, 0.05, 8, 26, 4.4]} /><meshStandardMaterial color="#f08a24" roughness={0.6} /></mesh>;
}
/** A little of what went in, floating on the finished cup. */
function Garnish({ y }: { y: number }) {
  const spices = useBrew((s) => (s.result ? s.spices : NONE));
  return <>{spices.map((id, i) => <group key={id} position={[i ? 0.16 : -0.14, y, i ? -0.12 : 0.12]} rotation-y={i * 1.4} scale={0.82}><SpiceModel id={id} /></group>)}</>;
}
const NONE: SpiceId[] = [];

function Stove() {
  const flame = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!flame.current) return;
    const on = acting('heat') && live.time > 0.3;
    flame.current.visible = on;
    flame.current.children.forEach((f, i) => { f.scale.y = 0.8 + 0.35 * Math.sin(clock.elapsedTime * 17 + i * 2.1); });
  });
  return (
    <group position={BENCH.pot}>
      <mesh position-y={0.06} castShadow receiveShadow><cylinderGeometry args={[1.05, 1.1, 0.12, 48]} /><Black /></mesh>
      {[0, 1, 2, 3].map((i) => <mesh key={i} position-y={0.31} rotation-y={(i * Math.PI) / 4}><boxGeometry args={[1.9, 0.07, 0.07]} /><Black /></mesh>)}
      <group ref={flame} visible={false}>
        {Array.from({ length: 14 }, (_, i) => {
          const a = (i / 14) * Math.PI * 2;
          return <mesh key={i} position={[Math.cos(a) * 0.62, 0.22, Math.sin(a) * 0.62]}><coneGeometry args={[0.07, 0.24, 10]} /><meshBasicMaterial color="#5ea8ff" transparent opacity={0.85} /></mesh>;
        })}
      </group>
    </group>
  );
}

function Mug() {
  const wall = useMemo(() => v2([[0.001, 0], [0.5, 0], [0.58, 0.08], [0.6, 1.2], [0.54, 1.2], [0.52, 0.14], [0.001, 0.1]]), []);
  return (
    <group position={BENCH.cup}>
      <Fill from={0.1} top={0.53} height={() => poured('serve') * 0.86} colour={COFFEE} />
      <Garnish y={0.98} />
      <mesh castShadow receiveShadow><latheGeometry args={[wall, 48]} /><meshStandardMaterial color="#f3e9da" roughness={0.4} side={2} /></mesh>
      <mesh position={[0.6, 0.62, 0]} rotation-z={-Math.PI / 2} castShadow><torusGeometry args={[0.3, 0.07, 12, 28, Math.PI]} /><meshStandardMaterial color="#f3e9da" roughness={0.4} /></mesh>
    </group>
  );
}

/** Davara and tumbler. The froth grows with every pour from a height. */
function Davara() {
  const tumbler = useRef<Group>(null);
  const milk = () => smoothstep(0.35, 0.68, progress('milk'));
  const wall = useMemo(() => v2([[0.001, 0], [0.62, 0], [0.7, 0.07], [0.8, 0.68], [0.95, 0.75], [0.77, 0.7], [0.66, 0.1], [0.001, 0.07]]), []);
  useFrame(() => {
    if (tumbler.current) tumbler.current.visible = !acting('pull') || live.time < 0.6;
  });
  const done = () => useBrew.getState().result !== null;
  return (
    <group position={BENCH.cup}>
      <Fill from={0.07} top={0.7} bottom={0.66} height={() => (done() ? 0.08 : poured('decoction') * 0.14 + milk() * 0.3)} colour={COFFEE} to="#a96f43" mix={milk} />
      <Fill from={() => 0.07 + 0.44} top={0.72} height={() => (done() ? 0 : clamp(progress('pull'), 0, 1.4) * 0.14)} colour="#e2c39d" rough={0.9} />
      <mesh castShadow receiveShadow><latheGeometry args={[wall, 52]} /><meshStandardMaterial {...STEEL} side={2} /></mesh>
      <group ref={tumbler}>
        <Finished done={done} />
      </group>
    </group>
  );
}
/** Beside the davara while you work, standing in it when the coffee is ready. */
function Finished({ done }: { done: () => boolean }) {
  const root = useRef<Group>(null);
  useFrame(() => root.current?.position.set(done() ? 0 : 1.55, done() ? 0.12 : 0, done() ? 0 : 0.5));
  return (
    <group ref={root}>
      <Fill from={0.07} top={0.345} bottom={0.3} height={() => (done() ? 1 : 0)} colour="#a96f43" />
      <Fill from={1.07} top={0.36} height={() => (done() ? 0.16 : 0)} colour="#e8cda9" rough={0.9} />
      <Garnish y={1.24} />
      <Tumbler />
    </group>
  );
}

const LOOKS = { pour: '#cfe0e4', milk: '#f7efe2', add: GROUNDS, serve: COFFEE, pull: '#b98a5e' } as const;

/** Whatever is falling, from the lip it leaves to the surface it lands on. */
function BrewStream({ method }: { method: MethodId }) {
  const mesh = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (!mesh.current) return;
    const act = stepNow()?.act as keyof typeof LOOKS | undefined;
    const on = live.flowing && !!act && act in LOOKS;
    mesh.current.visible = on;
    if (!on) return;
    const pot = POTS[method];
    const lip = act === 'serve' ? ([pot.spout[0] - pot.grip[0], pot.spout[1] - pot.grip[1]] as const) : LIPS[act === 'pour' ? 'kettle' : act === 'milk' ? 'jug' : act === 'add' ? 'jar' : 'tumbler'];
    const [dx, dy] = turn(lip, hands.tilt);
    const from = hands.right[1] + dy;
    const cup = act === 'serve' || act === 'milk' || act === 'pull';
    const to = Math.min(from - 0.1, cup ? (method === 'coldbrew' ? 0.7 : 0.45) : pot.up + { filter: 1.8, moka: 0.5, press: 0.3 + clamp(progress('pour'), 0, 1.2) * 1.5, chemex: 2.4, v60: 2.1, aeropress: 1.7 + clamp(progress('pour'), 0, 1.2) * 0.95, coldbrew: 0.3 + clamp(progress('pour'), 0, 1.2) * 2 }[method]);
    mesh.current.position.set(hands.right[0] - CORNER.brew + dx, (from + to) / 2, hands.right[2]);
    const wide = act === 'add' ? 0.13 : (act === 'pull' ? 0.08 : 0.055) * (1 + Math.sin(clock.elapsedTime * 30) * 0.06);
    mesh.current.scale.set(wide, from - to, wide);
    const m = mesh.current.material as MeshStandardMaterial;
    m.color.set(LOOKS[act]);
    m.roughness = act === 'add' ? 1 : 0.25;
  });
  return <mesh ref={mesh} visible={false}><cylinderGeometry args={[1.1, 0.75, 1, 16]} /><meshStandardMaterial /></mesh>;
}
