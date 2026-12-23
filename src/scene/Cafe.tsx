/** Everything around the machine: counter, lights and scattered beans. */
import { Environment, Lightformer } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { Object3D, SphereGeometry, type Group, type InstancedMesh } from 'three';
import { BEANS } from '../model/beans';
import { stage } from '../store/director';
import { useLab, type Theme } from '../store/useLab';
import { woodTexture } from './textures';

export const MOODS = {
  dark: { counter: '#a9774c', steam: '#f8efe2', ambient: 1.5, key: 760, keyColour: '#ffe9cf', rim: 130, environment: 1 },
  light: { counter: '#d3ab7f', steam: '#ffffff', ambient: 2, key: 560, keyColour: '#fff3e2', rim: 60, environment: 1.15 },
} as const;

export function Cafe({ theme }: { theme: Theme }) {
  const mood = MOODS[theme];
  const wood = useMemo(() => {
    const t = woodTexture();
    t.repeat.set(17, 1.6);
    return t;
  }, []);

  return (
    <group>
      <hemisphereLight args={['#ffe9cf', '#2a1710', mood.ambient]} />
      <KeyLight intensity={mood.key} colour={mood.keyColour} rim={mood.rim} />

      {/* Reflections: a handful of soft boxes rendered once into a cube map. No HDR download. */}
      <Environment key={theme} resolution={256} frames={1} environmentIntensity={mood.environment}>
        <color attach="background" args={[theme === 'dark' ? '#3a291c' : '#8a7560']} />
        <Lightformer form="rect" intensity={5} color="#ffe2bd" position={[-5, 4, 4]} scale={[2.4, 6, 1]} />
        <Lightformer form="rect" intensity={2.4} color="#ff9b47" position={[6, 3, 2]} scale={[1.2, 7, 1]} />
        <Lightformer form="rect" intensity={2} color="#fff4e4" position={[0, 8, 0]} rotation-x={Math.PI / 2} scale={[8, 2, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#ffd9ae" position={[0, 2, 9]} scale={[7, 0.8, 1]} />
      </Environment>

      {/* One long counter. Behind it there is only the page, like a product photo. */}
      <mesh position={[5, -0.3, 0]} receiveShadow>
        <boxGeometry args={[130, 0.6, 10.6]} />
        <meshStandardMaterial map={wood} bumpMap={wood} bumpScale={0.4} color={mood.counter} roughness={0.55} metalness={0.03} />
      </mesh>
      <Beans />
    </group>
  );
}

/** The main light, with an edge light behind it. Both follow the barista along the bar. */
function KeyLight({ intensity, colour, rim }: { intensity: number; colour: string; rim: number }) {
  const rig = useRef<Group>(null);
  const aim = useMemo(() => new Object3D(), []);
  const odd = useRef(false);
  useFrame(({ gl }, dt) => {
    // Shadows move slowly enough to redraw on every other frame.
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = odd.current = !odd.current;
    if (!rig.current) return;
    const gap = stage.corner - rig.current.position.x;
    rig.current.position.x += gap * (Math.abs(gap) > 30 ? 1 : 1 - Math.exp(-dt * 2.4));
  });
  return (
    <group ref={rig}>
      <primitive object={aim} position={[1.5, 2, -0.5]} />
      <spotLight
        target={aim}
        position={[-5.5, 13, 11]}
        angle={0.62}
        penumbra={0.9}
        intensity={intensity}
        color={colour}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
        shadow-radius={6}
      />
      <pointLight position={[8.5, 9.5, -5.6]} intensity={rim} color="#fff0dd" distance={16} />
    </group>
  );
}

/** Coffee beans: squashed spheres with a groove pressed into the flat side. */
function Beans() {
  const bean = useLab((s) => s.recipe.bean);
  const mesh = useRef<InstancedMesh>(null);
  const shape = useMemo(() => {
    const g = new SphereGeometry(1, 20, 14);
    const p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) {
      let y = p.getY(i) * 0.55;
      const groove = Math.exp(-((p.getZ(i) / 0.13) ** 2));
      if (y > 0) y = y * 0.75 - groove * 0.24 * (1 - Math.abs(p.getX(i)));
      p.setXYZ(i, p.getX(i), y, p.getZ(i) * 0.7);
    }
    g.computeVertexNormals();
    return g;
  }, []);

  // Fixed pseudo-random scatter, so the counter looks the same on every visit.
  const spots = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => {
        const r = (n: number) => Math.abs(Math.sin(i * 127.1 + n * 311.7) * 43758.5453) % 1;
        return { x: 8.2 + (r(1) - 0.5) * 1.5, z: 1.7 + (r(2) - 0.5) * 1.3, turn: r(3) * 6.28, tilt: (r(4) - 0.5) * 0.9 };
      }),
    [],
  );
  useLayoutEffect(() => {
    const d = new Object3D();
    spots.forEach((s, i) => {
      d.position.set(s.x, 0.075, s.z);
      d.rotation.set(s.tilt, s.turn, 0);
      d.scale.setScalar(0.14);
      d.updateMatrix();
      mesh.current?.setMatrixAt(i, d.matrix);
    });
    if (mesh.current) mesh.current.instanceMatrix.needsUpdate = true;
  }, [spots]);

  return (
    <instancedMesh ref={mesh} args={[shape, undefined, spots.length]} castShadow receiveShadow frustumCulled={false}>
      <meshStandardMaterial color={BEANS[bean].colour} roughness={0.45} />
    </instancedMesh>
  );
}
