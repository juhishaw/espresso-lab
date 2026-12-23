/**
 * The espresso stream, plus loose drops.
 *
 * The stream is one open tube whose shape is computed in the vertex shader: beads
 * gather across the basket, pull into a cone, then fall as a thin, swaying ribbon.
 * `uHead` and `uTail` are the ends of the ribbon along its path (0 = basket,
 * 1 = coffee surface), so it can start falling and later detach.
 */
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { Color, DoubleSide, Object3D, ShaderMaterial, SRGBColorSpace, type InstancedMesh, type MeshStandardMaterial } from 'three';
import { streamColour } from '../model/coffeeColour';
import { live } from '../store/shotRunner';
import { BASKET_Y, surfaceY } from './layout';
import { NOISE_GLSL } from './noise';

const vertexShader = /* glsl */ `
uniform float uTop, uBottom, uHead, uTail, uFlow, uTime, uSway;
varying float vFall;
varying vec3 vNormalView;
varying vec2 vUv2;
void main() {
  float along = mix(uTail, uHead, 1.0 - uv.y);
  float fall = along * (uTop - uBottom);
  // Cone under the basket, narrowing as gravity takes over.
  float cone = 0.5 * smoothstep(0.0, 0.7, uFlow) * pow(1.0 - smoothstep(0.0, 0.62, fall), 2.4);
  float ribbon = 0.02 + 0.026 * sqrt(uFlow);
  float bulge = 1.0 + 0.16 * sin(fall * 13.0 - uTime * 15.0) * uSway;
  float tip = smoothstep(0.0, 0.05, uHead - along) * smoothstep(-0.001, 0.05, along - uTail + step(uTail, 0.001));
  float radius = (cone + ribbon * bulge) * tip;
  float angle = uv.x * 6.2831853;
  vec3 dir = vec3(cos(angle), 0.0, sin(angle));
  vec3 p = dir * radius;
  p.x += sin(fall * 4.0 - uTime * 6.0) * 0.012 * fall * uSway;
  p.z += cos(fall * 3.3 - uTime * 5.0) * 0.012 * fall * uSway;
  p.y = uTop - fall;
  vFall = fall;
  vUv2 = uv;
  vNormalView = normalize(normalMatrix * normalize(dir + vec3(0.0, -cone * 1.6, 0.0)));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const fragmentShader = /* glsl */ `
uniform vec3 uColor;
uniform float uTime;
varying float vFall;
varying vec3 vNormalView;
varying vec2 vUv2;
${NOISE_GLSL}
void main() {
  // Tiger stripes: stretched noise sliding down the stream.
  float stripes = fbm(vec2(sin(vUv2.x * 6.2831853) * 2.2 + 4.0, vFall * 1.6 - uTime * 2.2));
  vec3 color = mix(uColor * 0.32, uColor * 1.25, smoothstep(0.3, 0.62, stripes));
  vec3 n = normalize(vNormalView);
  float light = 0.42 + 0.7 * max(dot(n, normalize(vec3(-0.5, 0.6, 0.65))), 0.0);
  float gloss = pow(max(dot(n, normalize(vec3(-0.35, 0.35, 0.87))), 0.0), 36.0);
  float rim = pow(1.0 - abs(n.z), 3.0) * 0.35;
  gl_FragColor = vec4(color * (light + rim) * 0.85 + vec3(1.0, 0.86, 0.62) * gloss * 0.5, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function Stream({ calm }: { calm: boolean }) {
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        side: DoubleSide,
        uniforms: {
          uTop: { value: BASKET_Y + 0.04 },
          uBottom: { value: 0 },
          uHead: { value: 0 },
          uTail: { value: 0 },
          uFlow: { value: 0 },
          uTime: { value: 0 },
          uSway: { value: 1 },
          uColor: { value: new Color() },
        },
      }),
    [],
  );
  const mesh = useRef<Object3D>(null);

  useFrame((_, dt) => {
    const { shot } = live;
    const u = material.uniforms as Record<string, { value: number }>;
    const since = shot.firstDrip === null ? -1 : shot.time - shot.firstDrip + shot.drainTime;
    // Free fall: distance grows with the square of time.
    const head = since < 0 ? 0 : Math.min(1, (since / 0.55) ** 2);
    const detached = Math.max(0, shot.drainTime - 0.55);
    const tail = Math.min(1, (detached / 0.5) ** 2);
    if (mesh.current) mesh.current.visible = head > 0.01 && tail < head;
    u.uHead!.value = head;
    u.uTail!.value = tail;
    u.uFlow!.value = shot.flow;
    u.uBottom!.value = surfaceY(shot.yield) - 0.02;
    u.uSway!.value = calm ? 0 : 1;
    u.uTime!.value += dt * (calm ? 0.35 : 1);
    const [r, g, b] = streamColour(shot);
    (material.uniforms.uColor!.value as Color).setRGB(r / 255, g / 255, b / 255, SRGBColorSpace);
  });

  return (
    <>
      <mesh ref={mesh} material={material} frustumCulled={false} visible={false}>
        <cylinderGeometry args={[1, 1, 1, 28, 90, true]} />
      </mesh>
      {!calm && <Drops />}
    </>
  );
}

const DROP_COUNT = 24;
const GRAVITY = 14;

/** Pooled drops: a few fall as the shot starts and ends, and a few splash off the surface. */
function Drops() {
  const mesh = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const drops = useMemo(
    () => Array.from({ length: DROP_COUNT }, () => ({ active: false, splash: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0 })),
    [],
  );
  const timer = useRef(0);

  useFrame((_, delta) => {
    if (!mesh.current) return;
    const dt = Math.min(delta, 0.05);
    const { shot } = live;
    const surface = surfaceY(shot.yield);
    timer.current -= dt;

    const wetEnough = shot.firstDrip !== null && shot.phase !== 'finished';
    if (wetEnough && timer.current <= 0) {
      const drop = drops.find((d) => !d.active);
      const splash = shot.flow > 0.5 && shot.phase === 'flowing';
      if (drop) {
        const a = Math.random() * Math.PI * 2;
        const spread = splash ? 0.05 : Math.random() * 0.4;
        Object.assign(drop, {
          active: true,
          splash,
          x: Math.cos(a) * spread,
          z: Math.sin(a) * spread,
          y: splash ? surface + 0.02 : BASKET_Y,
          vx: splash ? Math.cos(a) * 0.35 : 0,
          vz: splash ? Math.sin(a) * 0.35 : 0,
          vy: splash ? 1.1 + Math.random() * 0.8 : 0,
          size: splash ? 0.012 + Math.random() * 0.01 : 0.03 + Math.random() * 0.015,
        });
      }
      timer.current = splash ? 0.09 : 0.12;
    }

    drops.forEach((d, i) => {
      if (d.active) {
        d.vy -= GRAVITY * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.z += d.vz * dt;
        if (d.vy < 0 && d.y < surface) d.active = false;
      }
      dummy.position.set(d.x, d.y, d.z);
      dummy.scale.setScalar(d.active ? d.size : 0);
      if (!d.splash) dummy.scale.y *= 1.5;
      dummy.updateMatrix();
      mesh.current!.setMatrixAt(i, dummy.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    const [r, g, b] = streamColour(shot);
    (mesh.current.material as MeshStandardMaterial).color.setRGB(r / 400, g / 400, b / 400, SRGBColorSpace);
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, DROP_COUNT]} frustumCulled={false}>
      <sphereGeometry args={[1, 10, 8]} />
      <meshStandardMaterial roughness={0.15} />
    </instancedMesh>
  );
}
