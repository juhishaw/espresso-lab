/** Everything around the machine: counter, wall, lights, and props. */
import { Environment, Lightformer } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { AdditiveBlending, Object3D, SphereGeometry, type Group, type InstancedMesh } from 'three';
import { BEANS } from '../model/beans';
import { stage } from '../store/director';
import { useLab, type Theme } from '../store/useLab';
import { glowTexture, woodTexture } from './textures';

export const MOODS = {
  dark: {
    background: '#14211f', wall: '#3f6b63', counter: '#b07f55', steam: '#f8f4ee',
    ambient: 1.6, key: 780, keyColour: '#fff1df', rim: 130, glow: 0.32, environment: 1.05,
  },
  light: {
    background: '#dfddd9', wall: '#cfe0d8', counter: '#c19a72', steam: '#ffffff',
    ambient: 1.75, key: 480, keyColour: '#fff5e8', rim: 60, glow: 0.16, environment: 1.05,
  },
} as const;

export function Cafe({ theme }: { theme: Theme }) {
  const mood = MOODS[theme];
  // One per counter, so the grain is the same size on both.
  const wood = useMemo(
    () =>
      [8, 3.7].map((x) => {
        const t = woodTexture();
        t.repeat.set(x, 1.6);
        return t;
      }),
    [],
  );

  return (
    <group>
      <color attach="background" args={[mood.background]} />
      <fog attach="fog" args={[mood.background, 44, 95]} />

      <hemisphereLight args={['#ffe9cf', '#2a1710', mood.ambient]} />
      <KeyLight intensity={mood.key} colour={mood.keyColour} rim={mood.rim} />

      {/* Reflections: a handful of soft boxes rendered once into a cube map. No HDR download. */}
      <Environment key={theme} resolution={256} frames={1} environmentIntensity={mood.environment}>
        <color attach="background" args={[theme === 'dark' ? '#33271e' : '#5d5046']} />
        <Lightformer form="rect" intensity={5} color="#ffe2bd" position={[-5, 4, 4]} scale={[2.4, 6, 1]} />
        <Lightformer form="rect" intensity={2.4} color="#ff9b47" position={[6, 3, 2]} scale={[1.2, 7, 1]} />
        <Lightformer form="rect" intensity={2} color="#fff4e4" position={[0, 8, 0]} rotation-x={Math.PI / 2} scale={[8, 2, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#ffd9ae" position={[0, 2, 9]} scale={[7, 0.8, 1]} />
      </Environment>

      {/* The counter, cut away on the right so the barista can stand behind it */}
      {(
        [
          [-30.6, -1.3, 60, 13],
          [25.4, 1.2, 52, 5.8],
        ] as const
      ).map(([x, z, w, d], i) => (
        <mesh key={x} position={[x, -0.3, z + 1]} receiveShadow>
          <boxGeometry args={[w, 0.6, d]} />
          <meshStandardMaterial map={wood[i]} bumpMap={wood[i]} bumpScale={0.5} color={mood.counter} roughness={0.55} metalness={0.03} />
        </mesh>
      ))}
      <mesh position={[0, 7, -7.5]}>
        <planeGeometry args={[320, 60]} />
        <meshStandardMaterial color={mood.wall} roughness={0.95} />
      </mesh>

      <Shelves at={-3.6} />
      <Shelves at={33.4} />
      <Lamps glow={mood.glow} />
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

/** Brass pendant lamps along the bar, with a glowing globe in each. */
function Lamps({ glow }: { glow: number }) {
  const pool = useMemo(glowTexture, []);
  return (
    <>
      {[-7.5, 9, 20, 31, 41.5].map((x) => (
        <group key={x} position={[x, 11.2, -5.4]}>
          <mesh position-y={5}><cylinderGeometry args={[0.03, 0.03, 9, 8]} /><meshStandardMaterial color="#2a2622" /></mesh>
          <mesh position-y={0.6}><cylinderGeometry args={[0.12, 0.34, 0.5, 28]} /><meshStandardMaterial color="#c79a55" metalness={1} roughness={0.3} /></mesh>
          {/* Its light on the wall is painted. Real point lights here cost more than half of every frame. */}
          <mesh position={[0, -1.6, -2.05]}><planeGeometry args={[17, 15]} /><meshBasicMaterial map={pool} color="#ffe2b8" transparent opacity={glow} blending={AdditiveBlending} depthWrite={false} fog={false} /></mesh>
          <mesh><sphereGeometry args={[0.62, 32, 24]} /><meshStandardMaterial color="#fff2dc" emissive="#ffd9a0" emissiveIntensity={1.4} roughness={0.4} /></mesh>
        </group>
      ))}
    </>
  );
}

/** Two plain shelves with jars, in the same warm palette. */
function Shelves({ at }: { at: number }) {
  return (
    <group position={[at, 9.4, -6.9]}>
      {[0, 2.7].map((y) => (
        <mesh key={y} position-y={y}><boxGeometry args={[9, 0.12, 1]} /><meshStandardMaterial color="#4a3526" roughness={0.8} /></mesh>
      ))}
      {[-3.8, -2.7, -1.6, 0.4, 1.4, 3.2].map((x, i) => (
        <mesh key={x} position={[x, 0.62 + (i % 2) * 2.7, 0]}><cylinderGeometry args={[0.36, 0.36, 1.1, 24]} /><meshStandardMaterial color={['#d08a5b', '#e8dcc6', '#7fa08f'][i % 3]} roughness={0.7} /></mesh>
      ))}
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
