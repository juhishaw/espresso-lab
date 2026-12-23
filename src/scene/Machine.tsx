/** The espresso machine: body, group head, naked portafilter, gauge and steam wand. */
import { RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { useColour } from '../store/useShop';
import { CatmullRomCurve3, Vector2, Vector3, type Group, type Mesh } from 'three';
import { BRAND } from '../brand';
import { stage } from '../store/director';
import { live } from '../store/shotRunner';
import { BASKET_Y, TRAY_TOP } from './layout';
import { gaugeAngle, gaugeTexture, plateTexture } from './textures';

const { machineBody, machineTrim, wood } = BRAND.scene;

const Chrome = ({ rough = 0.16 }: { rough?: number }) => (
  <meshStandardMaterial color="#d9d4cd" metalness={1} roughness={rough} />
);
const Brass = () => <meshStandardMaterial color={machineTrim} metalness={1} roughness={0.28} />;
const Enamel = () => (
  <meshPhysicalMaterial color={machineBody} metalness={0.1} roughness={0.5} clearcoat={0.35} clearcoatRoughness={0.4} />
);

export function Machine() {
  return (
    <group>
      <Body />
      <DripTray />
      <GroupHead />
      <Portafilter />
      <Gauge position={[1.42, 4.95, -0.72]} />
      <SteamWand />
      <CupRail />
    </group>
  );
}

function Body() {
  const plate = useMemo(() => plateTexture(BRAND.machinePlate), []);
  return (
    <group>
      {/* Back column */}
      <RoundedBox args={[4.6, 4.6, 1.7]} radius={0.16} smoothness={4} position={[0, 2.3, -2.75]} castShadow receiveShadow>
        <Enamel />
      </RoundedBox>
      {/* Polished splash plate behind the cup */}
      <mesh position={[0, 2.2, -1.88]} receiveShadow>
        <planeGeometry args={[3.9, 3.5]} />
        <meshStandardMaterial color="#8d857c" metalness={0.95} roughness={0.34} />
      </mesh>
      {/* Overhanging head */}
      <RoundedBox args={[4.8, 1.5, 2.9]} radius={0.22} smoothness={5} position={[0, 4.95, -2.2]} castShadow receiveShadow>
        <Enamel />
      </RoundedBox>
      {[4.22, 5.68].map((y) => (
        <RoundedBox key={y} args={[4.86, 0.07, 2.96]} radius={0.03} position={[0, y, -2.2]}>
          <Brass />
        </RoundedBox>
      ))}
      <mesh position={[-1.12, 5.06, -0.735]}>
        <planeGeometry args={[2.15, 0.336]} />
        <meshStandardMaterial map={plate} metalness={0.55} roughness={0.38} />
      </mesh>
    </group>
  );
}

function DripTray() {
  return (
    <group>
      <RoundedBox args={[4.4, TRAY_TOP - 0.04, 3.4]} radius={0.06} position={[0, (TRAY_TOP - 0.04) / 2, -0.3]} castShadow receiveShadow>
        <meshStandardMaterial color="#1b1613" metalness={0.6} roughness={0.45} />
      </RoundedBox>
      {Array.from({ length: 21 }, (_, i) => (
        <mesh key={i} position={[(i - 10) * 0.2, TRAY_TOP - 0.02, -0.3]} receiveShadow castShadow>
          <boxGeometry args={[0.09, 0.04, 3.2]} />
          <Chrome rough={0.3} />
        </mesh>
      ))}
    </group>
  );
}

function GroupHead() {
  return (
    <group>
      {/* Neck joining the group to the body */}
      <mesh position={[0, 4.35, -0.55]} rotation-x={Math.PI / 2} castShadow>
        <cylinderGeometry args={[0.42, 0.5, 0.9, 32]} />
        <Chrome />
      </mesh>
      {(
        [
          [4.62, 0.4, 0.46, 0.22],
          [4.34, 0.56, 0.62, 0.38],
          [3.98, 0.86, 0.9, 0.34],
          [3.77, 0.94, 0.94, 0.1],
        ] as const
      ).map(([y, top, bottom, h]) => (
        <mesh key={y} position={[0, y, 0]} castShadow>
          <cylinderGeometry args={[top, bottom, h, 48]} />
          <Chrome />
        </mesh>
      ))}
      <mesh position={[0, 4.78, 0]} castShadow>
        <sphereGeometry args={[0.2, 24, 16]} />
        <Brass />
      </mesh>
    </group>
  );
}

/** A "naked" portafilter: no spouts, so you can watch the coffee gather and fall. */
export function PortafilterModel() {
  const grounds = useRef<Mesh>(null);
  useFrame(() => {
    if (!grounds.current) return;
    const { action, time } = stage;
    // Heaps up under the grinder, then the tamper presses it flat.
    const fill = action === 'grind' ? Math.min(1, Math.max(0, (time - 0.8) / 1.7)) : 1;
    const pressed = action === 'grind' ? 0 : action === 'tamp' ? Math.min(1, Math.max(0, (time - 0.75) / 0.4)) : 1;
    grounds.current.visible = fill > 0.02;
    grounds.current.scale.set(0.3 + 0.36 * Math.sqrt(fill), 0.52 * fill * (1 - pressed) + 0.03, 0.3 + 0.36 * Math.sqrt(fill));
    grounds.current.position.y = 0.38 + 0.08 * (1 - pressed) * fill;
  });
  const profile = useMemo(
    () =>
      [
        [0.66, 0],
        [0.74, 0],
        [0.8, 0.06],
        [0.82, 0.3],
        [0.88, 0.34],
        [0.88, 0.58],
        [0.7, 0.6],
        [0.66, 0.1],
        [0.66, 0],
      ].map(([x, y]) => new Vector2(x, y)),
    [],
  );
  return (
    <group>
      <mesh castShadow>
        <latheGeometry args={[profile, 64]} />
        <meshStandardMaterial color="#d9d4cd" metalness={1} roughness={0.18} side={2} />
      </mesh>
      <mesh ref={grounds} castShadow receiveShadow>
        <sphereGeometry args={[1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#3a2013" roughness={1} />
      </mesh>
      {/* Basket underside */}
      <mesh position={[0, 0.05, 0]} rotation-x={Math.PI / 2}>
        <circleGeometry args={[0.67, 48]} />
        <meshStandardMaterial color="#8a7058" metalness={0.5} roughness={0.5} emissive="#5a3a20" emissiveIntensity={0.5} side={2} />
      </mesh>
      {/* Handle, pointing towards the barista */}
      <group position={[0, 0.36, 0.82]} rotation-x={Math.PI / 2 + 0.1}>
        <mesh position={[0, 0.18, 0]} castShadow>
          <cylinderGeometry args={[0.12, 0.17, 0.44, 24]} />
          <Chrome />
        </mesh>
        <mesh position={[0, 0.44, 0]} castShadow>
          <cylinderGeometry args={[0.17, 0.17, 0.08, 24]} />
          <Brass />
        </mesh>
        <mesh position={[0, 1.12, 0]} castShadow>
          <cylinderGeometry args={[0.21, 0.145, 1.3, 32]} />
          <meshPhysicalMaterial color={wood} roughness={0.42} clearcoat={0.7} clearcoatRoughness={0.25} />
        </mesh>
        <mesh position={[0, 1.77, 0]} scale={[1, 0.45, 1]} castShadow>
          <sphereGeometry args={[0.21, 32, 16]} />
          <Brass />
        </mesh>
      </group>
    </group>
  );
}

/** The one locked into the machine. It vanishes while the barista is carrying it. */
function Portafilter() {
  const root = useRef<Group>(null);
  useFrame(() => {
    if (root.current) root.current.visible = !['grind', 'tamp', 'lock'].includes(stage.action);
  });
  return (
    <group ref={root} position={[0, BASKET_Y, 0]} rotation-y={0.85}>
      <PortafilterModel />
    </group>
  );
}

/** Reads the simulated pressure live. */
function Gauge({ position }: { position: [number, number, number] }) {
  const needle = useRef<Group>(null);
  const face = useMemo(gaugeTexture, []);
  useFrame((_, dt) => {
    if (!needle.current) return;
    const target = gaugeAngle(live.shot.pressure) - Math.PI / 2;
    needle.current.rotation.z += (target - needle.current.rotation.z) * Math.min(1, dt * 10);
  });
  return (
    <group position={position}>
      <mesh rotation-x={Math.PI / 2} castShadow>
        <cylinderGeometry args={[0.47, 0.5, 0.14, 48]} />
        <Brass />
      </mesh>
      <mesh position-z={0.075}>
        <circleGeometry args={[0.41, 48]} />
        <meshStandardMaterial map={face} roughness={0.6} />
      </mesh>
      <group ref={needle} position-z={0.09}>
        <mesh position-y={0.12}>
          <boxGeometry args={[0.025, 0.36, 0.01]} />
          <meshStandardMaterial color="#a23a14" />
        </mesh>
      </group>
      <mesh position-z={0.09} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.045, 0.045, 0.04, 20]} />
        <Brass />
      </mesh>
    </group>
  );
}

/** Hangs beside the machine, and swings out over the counter to froth milk where you can see it. */
function SteamWand() {
  const arm = useRef<Group>(null);
  const curve = useMemo(() => new CatmullRomCurve3([[0, 0.05, 0], [0, -0.3, 0.1], [0, -1.05, 0.85], [0, -2.1, 1.62], [0, -2.72, 1.9]].map(([x, y, z]) => new Vector3(x, y, z))), []);
  useFrame((_, dt) => {
    if (arm.current) arm.current.rotation.y += ((stage.action === 'steam' ? 0.7 : 0) - arm.current.rotation.y) * (1 - Math.exp(-dt * 9));
  });
  return (
    <group position={[2.02, 4.16, -1.1]}>
      <mesh castShadow><sphereGeometry args={[0.17, 24, 16]} /><Brass /></mesh>
      <group ref={arm}>
        <mesh castShadow><tubeGeometry args={[curve, 48, 0.065, 18]} /><Chrome /></mesh>
        <mesh position={[0, -2.74, 1.905]} castShadow><sphereGeometry args={[0.095, 24, 18]} /><Chrome /></mesh>
        <mesh position={[0, -1.35, 1.09]} rotation-x={0.82} castShadow><cylinderGeometry args={[0.1, 0.1, 0.55, 22]} /><meshStandardMaterial color="#17110e" roughness={0.75} /></mesh>
      </group>
    </group>
  );
}

/** Warm cups stacked on top. */
function CupRail() {
  const colour = useColour('cups');
  const profile = useMemo(
    () => [[0.001, 0], [0.2, 0], [0.24, 0.05], [0.37, 0.42], [0.34, 0.42], [0.2, 0.08], [0.001, 0.07]].map(([x, y]) => new Vector2(x, y)),
    [],
  );
  const cups: [number, number, number][] = [
    [-1.7, 5.74, -1.7], [-0.85, 5.74, -1.7], [0, 5.74, -1.7], [0.85, 5.74, -1.7], [1.7, 5.74, -1.7],
    [-1.28, 5.74, -2.5], [-0.42, 5.74, -2.5], [0.42, 5.74, -2.5], [1.28, 5.74, -2.5],
    [-1.7, 5.98, -1.7], [0.85, 5.98, -1.7],
  ];
  return (
    <group>
      {cups.map((p, i) => (
        <mesh key={i} position={p} castShadow>
          <latheGeometry args={[profile, 36]} />
          <meshPhysicalMaterial color={colour} roughness={0.35} clearcoat={0.6} side={2} />
        </mesh>
      ))}
      {[0.32].map((h) => (
        <group key={h} position-y={5.7 + h}>
          {[-0.78, -3.55].map((z) => (
            <mesh key={z} position={[0, 0, z]} rotation-z={Math.PI / 2}>
              <cylinderGeometry args={[0.035, 0.035, 4.6, 12]} />
              <Brass />
            </mesh>
          ))}
        </group>
      ))}
      {[-2.3, 0, 2.3].map((x) => (
        <mesh key={x} position={[x, 5.86, -0.78]}>
          <cylinderGeometry args={[0.03, 0.03, 0.36, 10]} />
          <Brass />
        </mesh>
      ))}
    </group>
  );
}
