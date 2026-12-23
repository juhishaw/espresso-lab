/**
 * Steam: a card that always faces the camera, drawn with domain-warped noise.
 * One quad and one shader looks softer than hundreds of particles, and costs less.
 */
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { Color, ShaderMaterial, type Mesh, type Vector3 } from 'three';
import { DRINKS } from '../model/drinks';
import { stage } from '../store/director';
import { useOrder } from '../store/useOrder';
import { drinkSpot, shotIsPoured } from './DrinkGlass';
import { live } from '../store/shotRunner';
import { SPOT } from './poses';
import { surfaceY } from './layout';
import { NOISE_GLSL } from './noise';

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const fragmentShader = /* glsl */ `
uniform float uTime, uStrength;
uniform vec3 uColor;
varying vec2 vUv;
${NOISE_GLSL}
void main() {
  vec2 p = vec2((vUv.x - 0.5) * 2.2, vUv.y * 2.4);
  // Wisps bend more the higher they rise.
  p.x += (fbm(vec2(vUv.y * 2.2 - uTime * 0.35, 3.0)) - 0.47) * 2.2 * vUv.y;
  vec2 warp = vec2(fbm(p * 1.6 + vec2(0.0, -uTime * 0.5)), fbm(p * 1.6 + vec2(5.2, -uTime * 0.42)));
  float wisps = smoothstep(0.28, 0.86, fbm(p * vec2(1.15, 0.7) + warp * 0.9 + vec2(0.0, -uTime * 0.55)));
  float width = mix(0.42, 0.95, vUv.y);
  float sides = 1.0 - smoothstep(width * 0.35, width, abs(p.x));
  float ends = smoothstep(0.0, 0.16, vUv.y) * (1.0 - smoothstep(0.35, 1.0, vUv.y));
  float edge = smoothstep(0.0, 0.1, vUv.x) * smoothstep(1.0, 0.9, vUv.x);
  gl_FragColor = vec4(uColor, wisps * sides * ends * edge * uStrength);
  #include <colorspace_fragment>
}`;

interface SteamProps {
  position: [number, number, number];
  size: [number, number];
  color: string;
  calm: boolean;
  /** 'cup' is the shot, 'idle' a faint wisp off the boiler, 'wand' the frother, 'drink' the finished cup. */
  source: 'cup' | 'idle' | 'wand' | 'drink';
}

const steamMaterial = () =>
  new ShaderMaterial({ vertexShader, fragmentShader, transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 }, uStrength: { value: 0 }, uColor: { value: new Color() } } });

/** The same steam, for anywhere: `at` says how much there should be right now. */
export function Wisp({ at, position, size, color, calm, flat }: Omit<SteamProps, 'source'> & { at: () => number; /** Its parent already faces the camera. */ flat?: boolean }) {
  const mesh = useRef<Mesh>(null);
  const material = useMemo(steamMaterial, []);
  useFrame(({ camera }, dt) => {
    if (!mesh.current) return;
    const { uStrength, uTime, uColor } = material.uniforms as { uStrength: { value: number }; uTime: { value: number }; uColor: { value: Color } };
    uStrength.value += (at() - uStrength.value) * Math.min(1, dt * 2);
    uTime.value += dt * (calm ? 0.12 : 0.6);
    uColor.value.set(color);
    if (!flat) mesh.current.rotation.y = Math.atan2(camera.position.x - (mesh.current.parent?.position.x ?? 0) - position[0], camera.position.z - position[2]);
  });
  return <mesh ref={mesh} position={position} material={material} renderOrder={5}><planeGeometry args={size} /></mesh>;
}

export function Steam({ position, size, color, calm, source }: SteamProps) {
  const mesh = useRef<Mesh>(null);
  const burst = useRef({ seen: live.godShots, amount: 0 });
  const material = useMemo(steamMaterial, []);

  useFrame(({ camera }, dt) => {
    if (!mesh.current) return;
    const { shot } = live;
    const b = burst.current;
    if (b.seen !== live.godShots) {
      b.seen = live.godShots;
      b.amount = calm ? 0 : 1;
    }
    b.amount *= Math.exp(-dt * 0.55);

    const { drink, built } = useOrder.getState();
    const spec = DRINKS[drink];
    const hot = spec.temperature === 'hot' && built > spec.build.indexOf('espresso');
    const wanted = {
      idle: 0.12,
      cup: (shotIsPoured() ? 0 : 0.4) * Math.min(1, shot.yield / 14) + b.amount * 1.1,
      wand: stage.action === 'steam' ? 0.85 : 0,
      drink: hot ? 0.5 : 0,
    }[source];
    const u = material.uniforms as Record<string, { value: number }>;
    u.uStrength!.value += (wanted - u.uStrength!.value) * Math.min(1, dt * 2);
    u.uTime!.value += dt * (calm ? 0.12 : 0.6 + b.amount * 1.4);
    (material.uniforms.uColor!.value as Color).set(color);

    if (source === 'cup') mesh.current.position.y = surfaceY(shot.yield) + size[1] / 2 + 0.1;
    if (source === 'drink') mesh.current.position.copy(drinkSpot).add({ x: 0, y: size[1] / 2, z: 0 } as Vector3);
    const { x, z } = mesh.current.position;
    // The machine's steam lives inside the machine's turned frame.
    const inBar = source === 'cup' || source === 'idle';
    mesh.current.rotation.y = Math.atan2(camera.position.x - (inBar ? SPOT.bar[0] : 0) - x, camera.position.z - z) - (inBar ? SPOT.barTurn : 0);
    mesh.current.scale.setScalar(1 + b.amount * 0.7);
  });

  return (
    <mesh ref={mesh} position={position} material={material} renderOrder={5}>
      <planeGeometry args={size} />
    </mesh>
  );
}
