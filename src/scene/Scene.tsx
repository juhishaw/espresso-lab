/** Root of the lazy-loaded 3D chunk. Default export so React.lazy can load it. */
import { PerformanceMonitor } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { useState } from 'react';
import { useLab } from '../store/useLab';
import { useReducedMotion } from '../ui/useMedia';
import { Barista } from './Barista';
import { BarTools } from './BarTools';
import { Cafe, MOODS } from './Cafe';
import { CameraRig } from './CameraRig';
import { CupAndScale } from './CupAndScale';
import { Customer } from './Customer';
import { DrinkGlass } from './DrinkGlass';
import { Machine } from './Machine';
import { SPOT } from './poses';
import { Steam } from './Steam';
import { Stream } from './Stream';

export default function Scene({ onContextLost }: { onContextLost: () => void }) {
  const theme = useLab((s) => s.theme);
  const paused = useLab((s) => s.latteOpen);
  const calm = useReducedMotion();
  const [quality, setQuality] = useState(1);
  // Beyond 1.5x, extra pixels cost a lot and are hard to see on a moving scene.
  const maxDpr = Math.min(window.devicePixelRatio, 1.5);
  const { steam } = MOODS[theme];

  return (
    <Canvas
      shadows="percentage"
      // Resolution drops before frame rate does.
      dpr={Math.max(0.75, maxDpr * quality)}
      frameloop={paused ? 'never' : 'always'}
      camera={{ fov: 30, near: 1, far: 120, position: [2, 6, 22] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', onContextLost, { once: true })}
      style={{ touchAction: 'none' }}
    >
      <PerformanceMonitor
        onDecline={() => setQuality((q) => Math.max(0.5, q - 0.2))}
        onIncline={() => setQuality((q) => Math.min(1, q + 0.2))}
      />
      <Cafe theme={theme} />
      <Barista calm={calm} />
      <Customer calm={calm} />
      <DrinkGlass />
      <BarTools />
      <group position={SPOT.bar} rotation-y={SPOT.barTurn}>
        <Machine />
        <CupAndScale calm={calm} />
        <Stream calm={calm} />
      <Steam source="cup" position={[0, 3, 0.1]} size={[1.9, 2.7]} color={steam} calm={calm} />
      <Steam source="idle" position={[-1.25, 7.2, -2]} size={[2.4, 2.6]} color={steam} calm={calm} />
      </group>
      <Steam source="wand" position={[SPOT.wandTip[0], 2.9, SPOT.wandTip[2] + 0.2]} size={[1.5, 2.6]} color={steam} calm={calm} />
      <Steam source="drink" position={SPOT.drink} size={[1.7, 2.8]} color={steam} calm={calm} />
      <CameraRig calm={calm} />
    </Canvas>
  );
}
