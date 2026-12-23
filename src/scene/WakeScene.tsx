/**
 * The opening film, in the game's own 3D: the barista rolls a bean to the grinder, the bean
 * roasts and splits, a shot pours, and a tall drink is built in layers. Everything is worked
 * out from `film.time`, so it can be scrubbed both ways. No video files.
 */
import { Environment, Lightformer, RoundedBox } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Color, LatheGeometry, MeshStandardMaterial, Object3D, ShaderMaterial, Spherical, SRGBColorSpace, Vector2, Vector3, type Group, type InstancedMesh, type Mesh, type MeshPhysicalMaterial, type PerspectiveCamera } from 'three';
import { createShot, DEFAULT_RECIPE, stepShot, type ShotState } from '../model/extraction';
import { stage } from '../store/director';
import { live } from '../store/shotRunner';
import { act, type Act } from './act';
import { beanHalf, smallBean } from './bean';
import { FallingBeans, Grinder } from './BarTools';
import { Coffee, Glass } from './CupAndScale';
import { Monstera, Tulsi } from './Decor';
import { liquidMaterial } from './DrinkGlass';
import { END, film, sceneAt, STARTS } from './film';
import { edgeOpacity } from './glassMaterial';
import { BASKET_Y, clamp, CUP, smoothstep } from './layout';
import { Folk, useFolk, type Look } from './Folk';
import { Far, Lens } from './Lens';
import { Machine, PortafilterModel } from './Machine';
import { Crate, MiniBarista } from './MiniBarista';
import { NOISE_GLSL } from './noise';
import { SPOT, type Vec } from './poses';
import { BigBean, Crank } from './Props';
import { Wisp } from './Steam';
import { Stream } from './Stream';
import { glowTexture, stoneTexture, woodTexture } from './textures';

/** Looks random, but is the same every time. */
const scatter = (i: number) => Math.abs(Math.sin(i * 127.1 + 11.7) * 43758.5453) % 1;
/** Seconds into a scene, by its number. */
const into = (scene: number) => film.time - STARTS[scene]!;
/** The close-ups happen far from the café, and the tall drink has its own stretch of bar. */
const STUDIO = 200;
const TALL = 40;

// ------------------------------------------------------------- camera

const VIEWS = (time: number): { target: Vec; radius: number; theta: number; phi: number } => {
  const scene = sceneAt(time);
  const drift = Math.sin(time * 0.25);
  if (scene === 0) {
    // Low beside the rolling bean, a thump as it bursts, then up and round to the crank.
    const k = smoothstep(1.7, 3.6, time);
    const close = smoothstep(3.6, 6.6, time);
    return { target: [6.9 + k * 0.1, 1.95 + k * 0.95, 1 - k * 0.4], radius: 13.4 + k * 0.7 - close * 1.7, theta: -0.42 + k * 0.72 - close * 0.16, phi: 1.5 - k * 0.12 };
  }
  if (scene < 4) return { target: [STUDIO, 2, 0], radius: 13.5 - smoothstep(0, 3, into(scene)) * 0.9, theta: drift * 0.12, phi: Math.PI / 2 - 0.03 };
  const k = smoothstep(0, 6, into(4));
  const end = smoothstep(-0.4, 1.6, into(5));
  return { target: [TALL + 0.1 + end * 0.3, 2.65 - end * 0.15, 0.6], radius: 12.4 + k * 0.7 + end * 0.6, theta: 0.62 - k * 0.72 + end * 0.12, phi: 1.36 + k * 0.08 };
};

function Shots({ still }: { still: boolean }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const s = useMemo(() => ({ ball: new Spherical(), target: new Vector3() }), []);
  useFrame(({ clock }, delta) => {
    // Glide to wherever the film should be. Jumping back to an earlier scene is quick, not instant.
    if (still) film.time = film.goal = END;
    else film.time += (film.goal - film.time) * (1 - Math.exp(-Math.min(delta, 0.05) * 12));
    const v = VIEWS(film.time);
    const narrow = size.width < size.height;
    const back = narrow ? Math.max(1, (0.92 * size.height) / size.width / 1.35) : Math.max(1, (1.25 * size.height) / size.width);
    s.target.fromArray(v.target);
    // On a phone, step back at the end so both of them fit beside the glass.
    const both = narrow ? smoothstep(-0.2, 1.6, into(5)) : 0;
    s.target.x += both * 0.35;
    // A hand-held camera is never quite still, and it jumps when things go bang.
    const bang = [1.95, STARTS[2]! + 1.4].reduce((sum, at) => sum + (film.time > at ? Math.exp(-(film.time - at) * 7) : 0), 0);
    const t = clock.elapsedTime;
    if (!still) {
      s.target.x += Math.sin(t * 0.7) * 0.03 + Math.sin(t * 47) * 0.09 * bang;
      s.target.y += Math.sin(t * 0.9 + 1) * 0.025 + Math.sin(t * 53) * 0.09 * bang;
    }
    camera.position.setFromSpherical(s.ball.set(v.radius * back * (1 + both * 0.36), v.phi, v.theta)).add(s.target);
    camera.lookAt(s.target);
    // The words get the left side, or the top on a phone.
    if (narrow) camera.setViewOffset(size.width, size.height, 0, -size.height * 0.15, size.width, size.height);
    else camera.setViewOffset(size.width, size.height, -size.width * 0.17, size.height * -0.03, size.width, size.height);
  }, -1);
  return null;
}

// ------------------------------------------------------------- the café

function Counter() {
  const stone = useMemo(stoneTexture, []);
  return <mesh position={[22, -0.35, 0]} receiveShadow><boxGeometry args={[110, 0.7, 10]} /><meshStandardMaterial map={stone} bumpMap={stone} bumpScale={0.9} color="#cdb798" roughness={0.5} /></mesh>;
}

/** Everything behind the counter. Out of focus, so it is about shapes and light. */
function Room() {
  const wood = useMemo(() => { const t = woodTexture(); t.repeat.set(12, 0.6); return t; }, []);
  const glow = useMemo(glowTexture, []);
  const plaster = <meshStandardMaterial color="#7d6650" roughness={1} />;
  const plank = <meshStandardMaterial map={wood} color="#7a4e2f" roughness={0.75} />;
  return (
    <group>
      <mesh position={[22, 9, -11]} receiveShadow><planeGeometry args={[130, 34]} />{plaster}</mesh>
      {/* The back counter, a long shelf, and the warm strip of light under it. */}
      <mesh position={[22, 0.4, -9.4]} receiveShadow><boxGeometry args={[110, 1, 3.2]} />{plank}</mesh>
      <mesh position={[22, 5.5, -10]} castShadow receiveShadow><boxGeometry args={[110, 0.3, 2]} />{plank}</mesh>
      <mesh position={[22, 5.32, -9.05]}><boxGeometry args={[110, 0.06, 0.1]} /><meshBasicMaterial color="#ffdf9e" /></mesh>
      {Array.from({ length: 14 }, (_, i) => <mesh key={i} position={[-14 + i * 6, 4, -10.9]}><planeGeometry args={[13, 6.4]} /><meshBasicMaterial map={glow} color="#ffb45c" transparent opacity={0.34} depthWrite={false} /></mesh>)}
      {[4.5, 6.2, 7.9, 12.4, 14.1, 37.5, 39.2, 40.9, 45, 46.7].map((x, i) => <Bag key={x} at={[x, 5.65, -9.7]} dark={i % 3 === 1} />)}
      {[0.4, 1.7, 3, 10, 11, 33, 34.3, 35.6, 43, 48.4].map((x, i) => <mesh key={x} position={[x, 6.13, -9.7]} castShadow><cylinderGeometry args={[0.42, 0.34, 0.95, 28]} /><meshStandardMaterial color={['#e9dfcd', '#7f9070', '#b9693f'][i % 3]} roughness={0.6} /></mesh>)}
      {[2.2, 3.6, 15, 34.6, 36, 46, 47.4].map((x) => <mesh key={x} position={[x, 1.65, -9.2]} castShadow><cylinderGeometry args={[0.5, 0.45, 1.5, 28]} /><meshStandardMaterial color="#c9c3b9" metalness={0.85} roughness={0.35} /></mesh>)}
      <group position={[-2.2, 0.9, -8.2]} scale={0.95}><Monstera /></group>
      <group position={[11.6, 0.9, -8.8]} scale={0.95}><Tulsi /></group>
      <group position={[33.4, 0.9, -8.2]} scale={0.95}><Monstera /></group>
      <group position={[45, 0.9, -8.8]} scale={0.95}><Tulsi /></group>
      {/* Bulbs on a string, and one big lamp in each half of the room. */}
      {Array.from({ length: 34 }, (_, i) => <mesh key={i} position={[-10 + i * 1.95, 8.1 + Math.abs(Math.sin(i * 0.62)) * 0.9, -9]}><sphereGeometry args={[0.1, 12, 10]} /><meshBasicMaterial color={[4.5, 2.4, 0.9]} toneMapped={false} /></mesh>)}
      {[1.2, 12.6, 36.2, 46.4].map((x) => (
        <group key={x} position={[x, 6.9, -7.6]}>
          <mesh position-y={3}><cylinderGeometry args={[0.03, 0.03, 5, 8]} /><meshBasicMaterial color="#1d110a" /></mesh>
          <mesh position-y={0.4}><cylinderGeometry args={[0.18, 0.9, 0.8, 36, 1, true]} /><meshStandardMaterial color="#b3823f" metalness={0.8} roughness={0.35} side={2} /></mesh>
          <mesh><sphereGeometry args={[0.32, 20, 16]} /><meshBasicMaterial color={[2.6, 1.45, 0.55]} toneMapped={false} /></mesh>
        </group>
      ))}
      <group position={[14.2, 0.9, -7]} rotation-y={-0.2}><Machine /></group>
    </group>
  );
}

function Bag({ at, dark }: { at: Vec; dark: boolean }) {
  return (
    <group position={at}>
      <RoundedBox args={[1.15, 1.75, 0.6]} radius={0.1} position-y={0.87} castShadow><meshStandardMaterial color={dark ? '#3a2416' : '#b98a5a'} roughness={0.85} /></RoundedBox>
      <mesh position={[0, 0.85, 0.31]}><planeGeometry args={[0.66, 0.7]} /><meshStandardMaterial color={dark ? '#d9b784' : '#2b1a10'} roughness={0.9} /></mesh>
    </group>
  );
}

/** Follows the story along the bar, so there is only ever one set of shadows to draw. */
function KeyLight() {
  const rig = useRef<Group>(null);
  const aim = useMemo(() => new Object3D(), []);
  useFrame(() => {
    if (rig.current) rig.current.position.x = sceneAt(film.time) < 4 ? (sceneAt(film.time) ? STUDIO : 7) : TALL;
  });
  return (
    <group ref={rig}>
      <primitive object={aim} position={[0, 2, 0]} />
      <spotLight target={aim} position={[-6, 12, 11]} angle={0.55} penumbra={0.9} intensity={620} color="#ffe6c4" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.04} shadow-radius={6} />
      <pointLight position={[6, 8, -5]} intensity={120} color="#ffcf94" distance={18} />
    </group>
  );
}

/** The film's directions. The first scene uses the same moves as the game. */
function script(clock: number): Act {
  if (sceneAt(film.time) < 4) {
    const a = act(clock, false, true);
    // One of the beans lands on his head.
    const bonk = film.time - 4.75;
    if (bonk > 0 && bonk < 0.9) return { ...a, mood: 'ouch', cap: Math.sin(Math.min(1, bonk / 0.5) * Math.PI) * 0.5, look: [7, 8, 1.5], pitch: 0 };
    return a;
  }
  const t = into(4);
  if (t < STARTS[5]! - STARTS[4]!) {
    // On the crates, turning the tap wheel. A look down at each new layer.
    const turning = LAYERS.some(({ from, to }) => t > from - 0.3 && t < to);
    const a = wheel();
    const [x, y, z] = WHEEL;
    return {
      feet: [x - 1.05, 2, z + 0.35], yaw: 1.05, ladder: true, mood: turning ? 'calm' : 'happy',
      right: [x + Math.cos(a) * 0.36, y + Math.sin(a) * 0.36, z + 0.16], left: [x - Math.cos(a) * 0.36, y - Math.sin(a) * 0.36, z + 0.16],
      pitch: 0.1, look: [TALL + 0.4, 1.8 + level(t) * 1.6, 0.8],
    };
  }
  // A pinch of pistachio from the crates, one step down, then: ta-da.
  const s = into(5);
  if (s < 1.9) {
    // Stays on his side of the glass and flicks the pistachio across.
    const flick = Math.sin(clock * 9) * 0.08;
    return { feet: [TALL - 2, 2, 0.75], yaw: 1.05, ladder: true, mood: 'happy', right: [TALL - 1.05, 4.4 + flick, 1.15], left: [TALL - 1.75, 3.2, 1.35], pitch: 0.08, look: [TALL + 0.3, 3.3, 0.8] };
  }
  // Off with his cap to the first customer, and to you.
  const tip = smoothstep(2.3, 2.7, s);
  return { feet: [TALL - 1.35, 0, 2.6], yaw: 0.25, own: true, mood: 'happy', cap: tip, right: [-0.5 + tip * 0.16, 1.2 + tip * 1.68, 0.36], left: [0.78, 1.55 + Math.sin(clock * 2) * 0.03, 0.5], pitch: tip * 0.08, nod: Math.sin(clock * 1.6) * 0.03 };
}

/** Puts the game's clockwork at the right moment for the first scene. */
function Prompter() {
  useFrame(() => {
    const t = film.time - 0.5;
    const grind = t - 2.5;
    if (sceneAt(film.time) > 0 || t < 0) Object.assign(stage, { action: 'idle', time: 0 });
    else if (grind < 0) Object.assign(stage, { action: 'beans', time: t });
    else Object.assign(stage, { action: 'grind', time: Math.min(grind, 2.95) });
  }, -2);
  useEffect(() => () => {
    Object.assign(stage, { action: 'idle', time: 0 });
    live.shot = createShot();
  }, []);
  return null;
}

// ------------------------------------------------------------- the tall drink

/** What goes in, bottom to top, and when. Saffron and milk, a shot, and a cap of foam. */
const LAYERS = [
  { from: 0.7, to: 1.6, top: 0.12, colour: '#e79a1f' },
  { from: 2.1, to: 3.5, top: 0.52, colour: '#f6e7cb' },
  { from: 4, to: 5.2, top: 0.79, colour: '#6b3416' },
  { from: 5.6, to: 6.6, top: 0.96, colour: '#fff8ea' },
] as const;
const DROPS = 22;
const share = (t: number, i: number) => smoothstep(LAYERS[i]!.from, LAYERS[i]!.to, t);
const level = (t: number) => LAYERS.reduce((sum, l, i) => sum + (l.top - (LAYERS[i - 1]?.top ?? 0)) * share(t, i), 0);
const WHEEL: Vec = [TALL - 0.95, 4.1, 0.35];
const wheel = () => LAYERS.reduce((a, _, i) => a + share(into(4), i) * 3.6, 0.4);
const H = 3.05;
const FLOOR = 0.24;
const inside = (k: number) => 0.78 + 0.27 * k ** 0.8;

function TallDrink() {
  const { material, uniforms } = useMemo(liquidMaterial, []);
  const foam = useRef<Mesh>(null);
  const pour = useRef<Mesh>(null);
  const hub = useRef<Group>(null);
  const nuts = useRef<InstancedMesh>(null);
  const drops = useRef<InstancedMesh>(null);
  const tint = useMemo(() => new Color(), []);
  const d = useMemo(() => new Object3D(), []);
  const [liquid, glass] = useMemo(() => {
    const at = (k: number) => FLOOR + k * (H - FLOOR);
    const side = Array.from({ length: 25 }, (_, i) => i / 24);
    return [
      new LatheGeometry(side.map((k) => new Vector2(inside(k) - 0.02, at(k))), 72),
      new LatheGeometry([[0.001, 0], [0.74, 0], [0.8, 0.05], ...side.map((k) => [inside(k) + 0.07, at(k)]), [inside(1) + 0.035, H + 0.03], ...side.toReversed().map((k) => [inside(k), at(k)]), [0.001, FLOOR]].map(([x, y]) => new Vector2(x, y)), 72),
    ];
  }, []);
  useEffect(() => {
    LAYERS.forEach((l, i) => uniforms.uColours.value[i]!.set(l.colour));
    for (let i = LAYERS.length; i < 6; i++) uniforms.uColours.value[i]!.set(LAYERS.at(-1)!.colour);
  }, [uniforms]);
  useFrame(({ clock }) => {
    const t = into(4);
    const full = level(t);
    uniforms.uLevel.value = full;
    uniforms.uTime.value = clock.elapsedTime;
    // Stirred up by each pour, then it settles, but never quite back to straight lines.
    uniforms.uSwirl.value = 0.06 + LAYERS.reduce((s, l) => s + (t > l.from ? 0.24 * Math.exp(-Math.max(0, t - l.to) * 1.1) * smoothstep(l.from, l.from + 0.4, t) : 0), 0);
    let top = 0;
    for (let i = 0; i < 6; i++) {
      const l = LAYERS[i];
      if (l) top += (l.top - (LAYERS[i - 1]?.top ?? 0)) * share(t, i);
      // A layer that is not in yet starts above the surface.
      uniforms.uTops.value[i] = l && share(t, i) < 1 ? 2 : l ? top : 2;
    }
    const y = FLOOR + full * (H - FLOOR);
    if (foam.current) {
      const now = Math.max(0, LAYERS.findLastIndex((l) => t > l.from));
      foam.current.visible = full > 0.004;
      foam.current.position.y = y;
      const puff = t > 6.4 ? Math.sin((t - 6.4) * 13) * Math.exp(-(t - 6.4) * 3.2) * 0.12 : 0;
      foam.current.scale.set(inside(full) - 0.02, 0.012 + (0.2 + puff) * share(t, 3), inside(full) - 0.02);
      (foam.current.material as MeshStandardMaterial).color.set(LAYERS[now]!.colour);
    }
    if (pour.current) {
      const i = LAYERS.findIndex((l) => t > l.from - 0.12 && t < l.to - 0.05);
      pour.current.visible = i >= 0;
      if (i >= 0) {
        const wide = 0.075 * (1 + Math.sin(clock.elapsedTime * 21) * 0.07) * (i === 3 ? 1.7 : i === 0 ? 0.8 : 1);
        pour.current.scale.set(wide, 4.05 - y, wide);
        pour.current.position.y = (4.05 + y) / 2;
        (pour.current.material as MeshStandardMaterial).color.set(LAYERS[i]!.colour);
      }
    }
    if (drops.current) {
      // Every layer splashes where it lands.
      LAYERS.forEach((l, k) => {
        for (let i = 0; i < DROPS; i++) {
          const n = k * DROPS + i;
          const age = t - l.from - 0.05 - scatter(n) * (l.to - l.from) * 0.8;
          const a = n * 2.4;
          const out = 0.5 + scatter(n + 50) * 0.9;
          const fly = age * (1.9 + scatter(n + 90) * 2.6) - age * age * 6.5;
          d.position.set(Math.cos(a) * out * age, y + fly, Math.sin(a) * out * age);
          d.rotation.set(0, 0, 0);
          d.scale.setScalar(age > 0 && fly > 0 ? 0.022 + scatter(n + 7) * 0.034 : 0);
          d.updateMatrix();
          drops.current!.setMatrixAt(n, d.matrix);
          drops.current!.setColorAt(n, tint.set(l.colour));
        }
      });
      drops.current.instanceMatrix.needsUpdate = true;
      if (drops.current.instanceColor) drops.current.instanceColor.needsUpdate = true;
    }
    if (hub.current) hub.current.rotation.z = wheel();
    if (nuts.current) {
      const s = into(5);
      nuts.current.visible = s > 0.3;
      for (let i = 0; i < 46; i++) {
        const r = Math.sqrt(scatter(i)) * 0.62;
        const a = i * 2.4;
        const fall = clamp((s - 0.35 - (i / 46) * 1.15) / 0.45, 0, 1);
        d.position.set(-1.35 + (Math.cos(a) * r + 1.35) * fall, 4.3 + (y + 0.15 - (r / 0.8) ** 2 * 0.09 - 4.3) * fall ** 2 + Math.sin(fall * Math.PI) * 0.4, 0.35 + (Math.sin(a) * r - 0.35) * fall);
        d.rotation.set(i, i * 2, i * 3 + (1 - fall) * 6);
        d.scale.set(0.085, 0.05, 0.055).multiplyScalar(fall > 0 ? 0.8 + ((i * 7) % 5) * 0.11 : 0);
        d.updateMatrix();
        nuts.current.setMatrixAt(i, d.matrix);
      }
      nuts.current.instanceMatrix.needsUpdate = true;
    }
  });
  const brass = <meshStandardMaterial color="#c79a55" metalness={0.95} roughness={0.26} />;
  return (
    <group position={[TALL + 0.35, 0, 0.8]}>
      <mesh position-y={0.06} receiveShadow castShadow><cylinderGeometry args={[1.45, 1.45, 0.12, 56]} /><meshStandardMaterial color="#6d4426" roughness={0.7} /></mesh>
      <group position-y={0.12}>
        <mesh geometry={liquid} material={material} castShadow />
        <mesh ref={foam}><sphereGeometry args={[1, 48, 14, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial roughness={0.55} /></mesh>
        <mesh geometry={glass} renderOrder={4} castShadow><meshStandardMaterial color="#f4f6f6" transparent roughness={0.04} envMapIntensity={2.6} depthWrite={false} onBeforeCompile={edgeOpacity} /></mesh>
        <instancedMesh ref={nuts} args={[undefined, undefined, 46]} frustumCulled={false} castShadow><boxGeometry args={[1.6, 1.6, 1.6]} /><meshStandardMaterial color="#8fae4e" roughness={0.75} /></instancedMesh>
        <instancedMesh ref={drops} args={[undefined, undefined, DROPS * LAYERS.length]} frustumCulled={false}><sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial roughness={0.15} /></instancedMesh>
        <mesh ref={pour} visible={false}><cylinderGeometry args={[1.15, 0.75, 1, 18]} /><meshStandardMaterial roughness={0.2} /></mesh>
      </group>
      {/* A brass tap on a post behind the glass, with a wheel to turn. */}
      <group>
        <mesh position={[0, 2.6, -1.75]} castShadow><cylinderGeometry args={[0.17, 0.2, 5.2, 32]} />{brass}</mesh>
        <mesh position={[0, 0.1, -1.75]} castShadow><cylinderGeometry args={[0.5, 0.56, 0.2, 40]} />{brass}</mesh>
        <mesh position={[0, 5.2, -1.75]} castShadow><sphereGeometry args={[0.26, 28, 20]} />{brass}</mesh>
        <mesh position={[0, 4.75, -0.86]} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.13, 0.15, 1.9, 28]} />{brass}</mesh>
        <mesh position={[0, 4.48, 0]} castShadow><cylinderGeometry args={[0.18, 0.11, 0.66, 30]} />{brass}</mesh>
        <mesh position={[-0.62, 4.1, -0.62]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.06, 0.06, 1.1, 18]} />{brass}</mesh>
      </group>
      <group ref={hub} position={[WHEEL[0] - TALL - 0.35, WHEEL[1], WHEEL[2] - 0.8]}>
        <mesh castShadow><torusGeometry args={[0.4, 0.05, 14, 48]} /><meshStandardMaterial color="#7f9070" roughness={0.4} /></mesh>
        {[0, 1, 2].map((i) => <mesh key={i} rotation-z={(i * Math.PI) / 3}><cylinderGeometry args={[0.028, 0.028, 0.78, 10]} /><meshStandardMaterial color="#7f9070" roughness={0.4} /></mesh>)}
        <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[0.1, 0.1, 0.16, 20]} />{brass}</mesh>
      </group>
      <group position={[3.6, 0, -1.7]}><Bag at={[0, 0, 0]} dark={false} /></group>
      <group position={[4.9, 0, -1.5]}><Bag at={[0, 0, 0]} dark /></group>
      <Bowl at={[-3.1, 0, 1.6]} colour="#8fae4e" />
      <group position={[-3.4, 0.5, -1.6]}><Crate /></group>
    </group>
  );
}

/** A bowl heaped with something small. */
function Bowl({ at, colour }: { at: Vec; colour: string }) {
  const heap = useRef<InstancedMesh>(null);
  const shape = useMemo(smallBean, []);
  const wall = useMemo(() => new LatheGeometry([[0.001, 0], [0.42, 0], [0.8, 0.5], [0.86, 0.78], [0.8, 0.78], [0.74, 0.5], [0.001, 0.08]].map(([x, y]) => new Vector2(x, y)), 44), []);
  useEffect(() => {
    const d = new Object3D();
    for (let i = 0; i < 150; i++) {
      const r = Math.sqrt(i / 150) * 0.72;
      d.position.set(Math.cos(i * 2.4) * r, 0.7 + (1 - (r / 0.75) ** 2) * 0.44, Math.sin(i * 2.4) * r);
      d.rotation.set(Math.sin(i * 12.9) * 0.9, i * 2, Math.sin(i * 78.2) * 0.9);
      d.scale.setScalar(0.115);
      d.updateMatrix();
      heap.current?.setMatrixAt(i, d.matrix);
    }
    if (heap.current) heap.current.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <group position={at}>
      <mesh geometry={wall} castShadow receiveShadow><meshStandardMaterial color="#7f9070" roughness={0.45} side={2} /></mesh>
      <mesh position-y={0.6} scale={[1, 0.62, 1]}><sphereGeometry args={[0.7, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color={colour} roughness={0.9} /></mesh>
      <instancedMesh ref={heap} args={[shape, undefined, 150]} castShadow receiveShadow frustumCulled={false}><meshStandardMaterial color={colour} roughness={0.6} /></instancedMesh>
    </group>
  );
}

const SPILT = 44;
/** The big bean bursts and small ones bounce over the counter. More jump out of the hopper as he cranks. */
function Spill() {
  const mesh = useRef<InstancedMesh>(null);
  const shape = useMemo(smallBean, []);
  const d = useMemo(() => new Object3D(), []);
  useFrame(() => {
    if (!mesh.current) return;
    mesh.current.visible = sceneAt(film.time) === 0;
    if (!mesh.current.visible) return;
    for (let i = 0; i < SPILT; i++) {
      const popped = i >= 28;
      const born = popped ? 3.5 + (i - 28) * 0.17 : 1.95 + scatter(i) * 0.35;
      const [x, y, z] = popped ? [8.4, 5.2, -0.7] : [8.2, 1.2, 2.7];
      const up = popped ? 3.4 + scatter(i + 3) * 2 : 3.2 + scatter(i + 3) * 4.5;
      const a = popped ? 0.4 + scatter(i + 9) * 2.4 : i * 2.4;
      const speed = 0.8 + scatter(i + 21) * 1.5;
      // Up and down once, then two smaller bounces, then it lies there.
      let age = Math.max(0, film.time - born);
      const first = (up + Math.sqrt(up * up + 2 * 14 * (y - 0.07))) / 14;
      const slide = Math.min(age, first + 0.9);
      let high = 0.07;
      if (age < first) high = y + up * age - 7 * age * age;
      else {
        age -= first;
        for (let v = 2.6; v > 0.8; v *= 0.5) {
          const hang = v / 7;
          if (age < hang) { high = 0.07 + v * age - 7 * age * age; break; }
          age -= hang;
        }
      }
      const spin = slide * 9;
      d.position.set(x + Math.cos(a) * speed * slide, Math.max(0.07, high), z + Math.sin(a) * speed * slide);
      const lying = high <= 0.071;
      d.rotation.set(lying ? 0 : spin, i + spin * 0.3, lying ? 0 : spin * 0.7);
      d.scale.setScalar(film.time > born ? 0.15 : 0);
      d.updateMatrix();
      mesh.current.setMatrixAt(i, d.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={mesh} args={[shape, undefined, SPILT]} frustumCulled={false} castShadow receiveShadow><meshStandardMaterial color="#5d301a" roughness={0.42} /></instancedMesh>;
}

const FRIEND: Look = { skin: '#b57a54', hair: '#17100d', style: 'long', kurta: true, trousers: '#e9dcc4', shirt: '#b8483a' };
/** The first customer of the day comes in for the finished drink. */
function Friend() {
  const { rig, m, drive } = useFolk();
  const root = useRef<Group>(null);
  useFrame((_, delta) => {
    if (!root.current) return;
    const s = into(5);
    root.current.visible = s > 0;
    const here = s > 1;
    const yay = here ? smoothstep(2.3, 2.7, s) * (1 - smoothstep(4.6, 5.4, s + Math.max(0, m.clock - done.current))) : 0;
    if (s < 3.3) done.current = m.clock;
    drive({
      feet: [here ? TALL + 2.55 : TALL + 12, 0, 2.4], yaw: -0.45, own: true, mood: s > 1.6 ? 'happy' : 'calm', look: [TALL + 0.4, 3, 0.9],
      right: [-0.52 - yay * 0.2, 1.06 + yay * 1.6 + Math.sin(m.clock * 9) * 0.07 * yay, 0.12 + yay * 0.25], left: [0.52 + yay * 0.2, 1.06 + yay * 1.6 - Math.sin(m.clock * 9) * 0.07 * yay, 0.12 + yay * 0.25],
    }, delta, false, here ? 40 : 0.01);
  });
  const done = useRef(0);
  return <group ref={root} visible={false}><Folk rig={rig} look={FRIEND} /></group>;
}

// ------------------------------------------------------------- the close-ups

/** Silk, smoke and pouring coffee. One scene washes over the last like liquid rising in a glass. */
function Backdrop() {
  const mesh = useRef<Mesh>(null);
  const material = useMemo(() => new ShaderMaterial({
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uWash: { value: new Vector2() }, uAspect: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy * 2.0, 0.9999, 1.0); }',
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uTime, uAspect; uniform vec2 uWash;
      ${NOISE_GLSL}
      // Folds of something thick and glossy, running up to the right.
      float silk(vec2 p, float seed, out float shine) {
        float y = p.y - 0.42 * p.x - 0.16 * sin(p.x * 2.4 + uTime * 0.35 + seed) - 0.07 * sin(p.x * 5.1 - uTime * 0.5 + seed * 2.0);
        float d = y * 5.5 + 0.7 * sin(p.x * 1.6 + seed);
        float body = smoothstep(1.55, 1.25, abs(d));
        float fold = sin(d * 3.4 + 1.3 * sin(p.x * 2.2 + uTime * 0.3 + seed));
        shine = pow(max(0.0, fold), 7.0) * body;
        return body * (0.62 + 0.38 * fold);
      }
      vec3 paint(vec2 p, float which) {
        float shine; vec3 c;
        if (which < 0.5) {
          c = mix(vec3(0.955, 0.92, 0.86), vec3(0.86, 0.785, 0.69), smoothstep(-0.2, 1.3, p.x * 0.7 + 0.3 - p.y * 0.4));
          float a = silk(p + vec2(-0.05, 0.12), 0.0, shine); c = mix(c, vec3(0.99, 0.965, 0.925) * (0.8 + 0.2 * a), step(0.01, a) * min(1.0, a * 1.7)) + shine * 0.12;
          float b = silk(p + vec2(-0.25, 0.42), 2.3, shine); c = mix(c, mix(vec3(0.72, 0.42, 0.16), vec3(0.95, 0.72, 0.42), b), min(1.0, b * 1.5)) + shine * 0.25;
        } else if (which < 1.5) {
          float r = length(p - vec2(0.32, -0.02));
          c = mix(vec3(0.36, 0.17, 0.075), vec3(0.085, 0.036, 0.018), smoothstep(0.0, 1.0, r));
          c += vec3(0.16, 0.07, 0.02) * fbm(p * 2.4 + vec2(uTime * 0.05, -uTime * 0.13)) * (1.0 - smoothstep(0.1, 1.0, r));
        } else {
          c = mix(vec3(0.2, 0.082, 0.035), vec3(0.64, 0.335, 0.18), smoothstep(-0.7, 0.6, p.y + 0.35 * p.x));
          float a = silk(p + vec2(-0.1, 0.1), 1.1, shine); c = mix(c, mix(vec3(0.13, 0.045, 0.015), vec3(0.6, 0.27, 0.09), a), min(1.0, a * 1.6)) + shine * vec3(0.75, 0.46, 0.24);
          float b = silk(p + vec2(-0.3, 0.46), 4.0, shine); c = mix(c, mix(vec3(0.16, 0.06, 0.02), vec3(0.74, 0.37, 0.14), b), min(1.0, b * 1.5)) + shine * vec3(0.7, 0.45, 0.25);
        }
        return c;
      }
      void main() {
        vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
        float wave = 0.05 * sin(p.x * 5.0 + uTime * 1.4) + 0.03 * sin(p.x * 11.0 - uTime * 2.0);
        vec2 edge = uWash * 1.24 - 0.12;
        vec2 over = smoothstep(vec2(0.0), vec2(0.006), edge - (vUv.yy + wave));
        vec3 c = paint(p, over.y > 0.5 ? 2.0 : over.x > 0.5 ? 1.0 : 0.0);
        // The rising edge catches the light.
        vec2 rim = (1.0 - smoothstep(vec2(0.0), vec2(0.022), abs(edge - (vUv.yy + wave)))) * step(vec2(0.001), uWash) * step(uWash, vec2(0.999));
        c += vec3(0.75, 0.45, 0.2) * (rim.x + rim.y) * 0.5;
        gl_FragColor = vec4(c + (hash21(vUv * 900.0) - 0.5) * 0.012, 1.0);
      }`,
  }), []);
  useFrame(({ size }, dt) => {
    if (!mesh.current) return;
    const u = material.uniforms as { uTime: { value: number }; uWash: { value: Vector2 }; uAspect: { value: number } };
    u.uTime.value += Math.min(dt, 0.05);
    u.uAspect.value = size.width / size.height;
    u.uWash.value.set(smoothstep(-0.35, 0.65, into(2)), smoothstep(-0.35, 0.65, into(3)));
  });
  return <mesh ref={mesh} material={material} frustumCulled={false} renderOrder={-10}><planeGeometry args={[1, 1]} /></mesh>;
}

const GREEN = new Color('#a3a968');
const BROWN = new Color('#7a4526');
const BITS = 34;

/** Green, then roasted, then open. It ends as the shower of pieces that falls into the basket. */
function TheBean() {
  const root = useRef<Group>(null);
  const halves = [useRef<Mesh>(null), useRef<Mesh>(null)];
  const skin = useRef<MeshPhysicalMaterial>(null);
  const seam = useRef<Mesh>(null);
  const bits = useRef<InstancedMesh>(null);
  const shape = useMemo(smallBean, []);
  const shapes = useMemo(() => [beanHalf(0), beanHalf(1)], []);
  const d = useMemo(() => new Object3D(), []);
  useFrame(({ clock }) => {
    if (!root.current || !bits.current) return;
    const t = clock.elapsedTime;
    const roast = into(2);
    const brew = into(3);
    const rise = smoothstep(-0.3, 1.1, into(1));
    const brown = smoothstep(-0.2, 1.3, roast);
    const open = smoothstep(1.35, 2.2, roast);
    const gone = smoothstep(-0.5, 0.35, brew);
    root.current.visible = gone < 1;
    root.current.position.set(STUDIO, 2 - (1 - rise) * 1.4 + Math.sin(t * 1.1) * 0.07 + gone * 3.4, 0);
    root.current.rotation.set(0.06, Math.sin(t * 0.55) * 0.3 * (1 - open) + (1 - rise) * -2.2, -0.3 * (1 - open) + Math.sin(t * 0.8) * 0.03);
    root.current.scale.setScalar(1.62 * (0.6 + 0.4 * rise) * (1 - gone * 0.7));
    if (seam.current) seam.current.visible = open < 0.08;
    const crack = roast > 0.9 && roast < 1.5 ? Math.sin(t * 60) * 0.012 : 0;
    halves.forEach((h, i) => {
      const s = i ? -1 : 1;
      h.current?.position.set(s * open * 0.42 + crack, 0, 0);
      h.current?.rotation.set(0, s * open * -0.5, -s * open * 0.3);
      if (h.current) (h.current.material as MeshPhysicalMaterial).color.copy(GREEN).lerp(BROWN, brown);
    });
    skin.current?.color.set('#e6d29a').lerp(BROWN, brown * 0.35);
    // Pieces: thrown outwards by the crack, hanging in the air, then poured into the basket.
    bits.current.visible = roast > 1.3 && brew < 2;
    for (let i = 0; i < BITS; i++) {
      const a = i * 2.39996;
      const r = 1.5 + scatter(i) * 3.6;
      const out = 1 - Math.exp(-Math.max(0, roast - 1.4 - (i % 5) * 0.03) * 2.6);
      const pull = smoothstep(-0.2 + (i / BITS) * 0.7, 0.55 + (i / BITS) * 0.7, brew);
      const [x, y, z] = [Math.cos(a) * r * out, 2 + Math.sin(a) * r * 0.75 * out + Math.sin(t * 0.8 + i) * 0.1, ((i % 7) / 7 - 0.4) * 3 * out];
      const drop = smoothstep(0.55, 1, pull);
      d.position.set(STUDIO + x * (1 - pull) + Math.cos(a) * 0.3 * pull, (y + (5.8 - y) * smoothstep(0, 0.6, pull)) * (1 - drop) + (BASKET_Y + 0.4) * drop, z * (1 - pull));
      d.rotation.set(t * 0.5 + i, t * 0.3 + i * 2, i);
      const s = (0.1 + ((i * 7) % 5) * 0.028) * smoothstep(0, 0.2, out) * (1 - 0.9 * smoothstep(0.9, 1, pull));
      d.scale.setScalar(s * 1.5);
      d.updateMatrix();
      bits.current.setMatrixAt(i, d.matrix);
    }
    bits.current.instanceMatrix.needsUpdate = true;
  });
  const steam = () => (into(2) > 1.2 && into(3) < 0 ? 0.9 : 0);
  return (
    <>
      <group ref={root}>
        {shapes.map((g, i) => <mesh key={i} ref={halves[i]} geometry={g} castShadow><meshPhysicalMaterial roughness={0.52} clearcoat={0.25} clearcoatRoughness={0.55} side={2} /></mesh>)}
        <mesh ref={seam} position-z={-0.06} scale={[0.07, 0.86, 0.3]}><sphereGeometry args={[1, 30, 24]} /><meshPhysicalMaterial ref={skin} roughness={0.9} /></mesh>
      </group>
      <instancedMesh ref={bits} args={[shape, undefined, BITS]} frustumCulled={false}><meshStandardMaterial color="#6d3c20" roughness={0.55} /></instancedMesh>
      <Wisp at={steam} position={[STUDIO - 0.6, 4.4, 0.4]} size={[2.6, 4]} color="#f5e6d2" calm={false} />
      <Wisp at={steam} position={[STUDIO + 0.7, 4.5, 0.3]} size={[2.4, 4.2]} color="#f5e6d2" calm={false} />
    </>
  );
}

/** A real simulated shot, wound forwards and backwards by the film. */
function TheShot() {
  const root = useRef<Group>(null);
  const filter = useRef<Group>(null);
  const frames = useMemo(() => {
    const list: ShotState[] = [createShot()];
    for (let i = 0; i < 60 * 30; i++) list.push(stepShot(list.at(-1)!, DEFAULT_RECIPE, 1 / 60));
    return list;
  }, []);
  useFrame(() => {
    if (!root.current || !filter.current) return;
    const t = into(3);
    const scene = sceneAt(film.time);
    root.current.visible = scene === 3 || (scene === 2 && t > -0.35);
    const first = frames.findIndex((f) => f.firstDrip !== null);
    // Starts at the first drip and runs at several times life speed.
    live.shot = scene === 3 && t > 1.3 ? frames[Math.min(frames.length - 1, Math.round(first + (t - 1.3) * 60 * 6))]! : frames[0]!;
    const come = smoothstep(-0.3, 0.75, t);
    root.current.position.set(STUDIO, -(1 - come) * 6 + 0.08, 0);
    filter.current.position.set((1 - come) * 6, BASKET_Y, 0);
  }, -1);
  return (
    <group ref={root} visible={false}>
      <group ref={filter} rotation-y={1.35}><PortafilterModel /></group>
      <Stream calm={false} />
      <group position-y={CUP.base}><Coffee calm={false} /><Glass /></group>
      <mesh position-y={CUP.base - 0.05} receiveShadow><cylinderGeometry args={[1.05, 1.05, 0.08, 56]} /><meshStandardMaterial color="#5a3319" roughness={0.5} /></mesh>
    </group>
  );
}

/** Only what is on screen gets drawn. */
function Sets() {
  const bar = useRef<Group>(null);
  const studio = useRef<Group>(null);
  useFrame(() => {
    const scene = sceneAt(film.time);
    if (bar.current) bar.current.visible = scene === 0 || scene > 3;
    if (studio.current) studio.current.visible = scene > 0 && scene < 4;
  }, -1);
  return (
    <>
      <group ref={bar}>
        <Far><Room /></Far>
        {[8.5, 41.5].map((x) => <pointLight key={x} position={[x, 4.8, -7.2]} intensity={60} distance={15} color="#ffb765" />)}
        <Counter />
        <Grinder />
        <Crank />
        <BigBean />
        <FallingBeans />
        <group position={[SPOT.grinder[0] - 0.2, 1.45, SPOT.grinder[2] + 0.75]} rotation-y={-0.25}><PortafilterModel /></group>
        <Bowl at={[4.1, 0, -1.4]} colour="#5a3018" />
        <group position={[10.9, 0.5, 1.2]} rotation-y={0.2}><Crate /></group>
        <MiniBarista calm={false} script={script} />
        <TallDrink />
        <Spill />
        <Friend />
      </group>
      <group ref={studio}>
        <Backdrop />
        <TheBean />
        <TheShot />
      </group>
    </>
  );
}

export default function WakeScene({ still, onReady, onContextLost }: { still: boolean; onReady: () => void; onContextLost: () => void }) {
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, Math.min(window.devicePixelRatio, 1.75)]}
      camera={{ fov: 30, near: 1, far: 90, position: [6, 4, 18] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', onContextLost, { once: true });
        gl.outputColorSpace = SRGBColorSpace;
        onReady();
      }}
    >
      <hemisphereLight args={['#ffe3c0', '#2a1710', 1.05]} />
      <Environment resolution={256} frames={1} environmentIntensity={0.9}>
        <color attach="background" args={['#5a4230']} />
        <Lightformer form="rect" intensity={5} color="#ffe2bd" position={[-5, 4, 4]} scale={[2.4, 6, 1]} />
        <Lightformer form="rect" intensity={2.4} color="#ff9b47" position={[6, 3, 2]} scale={[1.2, 7, 1]} />
        <Lightformer form="rect" intensity={2} color="#fff4e4" position={[0, 8, 0]} rotation-x={Math.PI / 2} scale={[8, 2, 1]} />
      </Environment>
      <KeyLight />
      <Prompter />
      <Shots still={still} />
      <Sets />
      <Lens on={() => sceneAt(film.time) === 0 || sceneAt(film.time) > 3} />
    </Canvas>
  );
}
