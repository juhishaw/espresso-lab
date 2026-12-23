/** The glass, the coffee inside it, and the scale with its live readout. */
import { RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { CanvasTexture, Color, SRGBColorSpace, Vector2, type Group, type Mesh } from 'three';
import { cremaColour } from '../model/coffeeColour';
import { live } from '../store/shotRunner';
import { shotIsPoured } from './DrinkGlass';
import { edgeOpacity } from './glassMaterial';
import { createCremaMaterial } from './cremaMaterial';
import { CUP, cremaThickness, liquidHeight, SCALE_TOP, TRAY_TOP } from './layout';

export function CupAndScale({ calm }: { calm: boolean }) {
  return (
    <group>
      <Scale />
      <group position={[0, CUP.base, 0]}>
        <Coffee calm={calm} />
        <Glass />
      </group>
    </group>
  );
}

export function Glass() {
  const profile = useMemo(() => {
    const { floor, innerRadius: ri, outerRadius: ro, height } = CUP;
    return [
      [0.001, 0], [ro - 0.06, 0], [ro, 0.05], [ro, height - 0.03], [ro - 0.03, height],
      [ri, height - 0.03], [ri, floor + 0.05], [ri - 0.06, floor], [0.001, floor],
    ].map(([x, y]) => new Vector2(x, y));
  }, []);
  // Plain transparency rather than `transmission`, which would render the scene twice.
  const glass = (
    <meshStandardMaterial
      color="#fff6ea"
      transparent
      roughness={0.04}
      metalness={0}
      envMapIntensity={2.2}
      depthWrite={false}
      onBeforeCompile={edgeOpacity}
    />
  );
  return (
    <group>
      <mesh renderOrder={3} castShadow>
        <latheGeometry args={[profile, 72]} />
        {glass}
      </mesh>
      <mesh position={[0.62, 0.86, 0]} renderOrder={3} rotation-z={-Math.PI / 2} scale={[1, 0.8, 1]}>
        <torusGeometry args={[0.36, 0.055, 16, 40, Math.PI]} />
        {glass}
      </mesh>
    </group>
  );
}

export function Coffee({ calm }: { calm: boolean }) {
  const root = useRef<Group>(null);
  const body = useRef<Mesh>(null);
  const crema = useRef<Mesh>(null);
  const material = useMemo(createCremaMaterial, []);
  const target = useMemo(() => new Color(), []);
  useEffect(() => () => material.dispose(), [material]);

  useFrame((_, dt) => {
    const { shot } = live;
    if (!root.current || !body.current || !crema.current) return;
    root.current.visible = shot.yield > 0.05 && !shotIsPoured();

    // Unit-height cylinders sitting on their base, stretched to the right depth.
    const level = Math.max(0.001, liquidHeight(shot.yield));
    const foam = Math.max(0.001, cremaThickness(shot.yield));
    body.current.scale.y = level;
    crema.current.position.y = CUP.floor + level;
    crema.current.scale.y = foam;

    const [r, g, b] = cremaColour(shot);
    target.setRGB(r / 255, g / 255, b / 255, SRGBColorSpace);
    material.color.lerp(target, shot.time < 0.2 ? 1 : Math.min(1, dt * 1.5));
    const u = material.userData.uniforms;
    if (!calm) u.uTime.value += dt * (0.25 + shot.flow * 0.5);
    u.uImpact.value = Math.min(1, shot.flow / 2);
  });

  return (
    <group ref={root} visible={false}>
      <mesh ref={body} position-y={CUP.floor}>
        <cylinderGeometry args={[CUP.innerRadius - 0.012, CUP.innerRadius - 0.04, 1, 56]} onUpdate={(g) => liftToBase(g)} />
        <meshStandardMaterial color="#3a1407" roughness={0.3} emissive="#2a0c02" emissiveIntensity={0.5} />
      </mesh>
      <mesh ref={crema} material={material}>
        <cylinderGeometry args={[CUP.innerRadius - 0.01, CUP.innerRadius - 0.012, 1, 56, 1]} onUpdate={(g) => liftToBase(g)} />
      </mesh>
    </group>
  );
}

/** Move a centred unit cylinder so it scales up from its base. Safe to call twice. */
function liftToBase(geometry: { computeBoundingBox(): void; boundingBox: { min: { y: number } } | null; translate(x: number, y: number, z: number): unknown }) {
  geometry.computeBoundingBox();
  const min = geometry.boundingBox?.min.y ?? 0;
  if (min !== 0) geometry.translate(0, -min, 0);
}

function Scale() {
  const height = SCALE_TOP - TRAY_TOP;
  return (
    <group position={[0, TRAY_TOP + height / 2, 0.12]}>
      <RoundedBox args={[2.3, height - 0.05, 2.1]} radius={0.08} smoothness={4} position-y={-0.025} castShadow receiveShadow>
        <meshStandardMaterial color="#191411" roughness={0.55} metalness={0.2} />
      </RoundedBox>
      <RoundedBox args={[1.9, 0.05, 1.62]} radius={0.02} position={[0, height / 2 - 0.025, -0.18]} receiveShadow>
        <meshStandardMaterial color="#2a2420" roughness={0.42} metalness={0.5} />
      </RoundedBox>
      <Readout />
    </group>
  );
}

/** A small LED screen: timer on the left, grams on the right. */
function Readout() {
  const { canvas, texture } = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 72;
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return { canvas, texture };
  }, []);
  const shown = useRef('');

  useFrame(() => {
    const { time, yield: grams } = live.shot;
    const text = `${time.toFixed(1)}s|${grams.toFixed(1)}g`;
    if (text === shown.current) return; // Only repaint when a digit changes.
    shown.current = text;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#0a0706';
    ctx.fillRect(0, 0, 512, 72);
    ctx.fillStyle = '#ffc163';
    ctx.font = '600 58px Mukta, sans-serif';
    ctx.textBaseline = 'middle';
    const [left, right] = text.split('|') as [string, string];
    ctx.textAlign = 'left';
    ctx.fillText(left, 26, 40);
    ctx.textAlign = 'right';
    ctx.fillText(right, 486, 40);
    texture.needsUpdate = true;
  });

  return (
    <mesh position={[0, -0.02, 1.056]}>
      <planeGeometry args={[1.35, 0.19]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}
