/** Root of the lazy-loaded 3D chunk. Default export so React.lazy can load it. */
import { PerformanceMonitor } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { useState } from 'react';
import { useLab } from '../store/useLab';
import { useReducedMotion } from '../ui/useMedia';
import { BarTools } from './BarTools';
import { BrewBar } from './BrewBar';
import { Cafe, MOODS } from './Cafe';
import { CameraRig } from './CameraRig';
import { CupAndScale } from './CupAndScale';
import { Customer } from './Customer';
import { DrinkGlass } from './DrinkGlass';
import { Decor } from './Decor';
import { GiantBean } from './GiantBean';
import { Machine } from './Machine';
import { MiniBarista } from './MiniBarista';
import { SPOT } from './poses';
import { Props } from './Props';
import { Steam } from './Steam';
import { Stream } from './Stream';

export default function Scene({ onContextLost }: { onContextLost: () => void }) {
  const theme = useLab((s) => s.theme);
  const paused = useLab((s) => s.latteOpen);
  const calm = useReducedMotion();
  const [quality, setQuality] = useState(1);
  // Sharp edges matter more than a steady 60, so a slow device drops to 1.5x at the lowest and never to a jagged picture.
  const sharpest = Math.min(window.devicePixelRatio, 2);
  const dpr = Math.max(Math.min(sharpest, 1.5), sharpest * quality);
  const { steam } = MOODS[theme];

  return (
    <Canvas
      shadows="percentage"
      dpr={dpr}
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
      <GiantBean calm={calm} />
      <MiniBarista calm={calm} />
      <Props calm={calm} />
      <Decor />
      <Customer calm={calm} />
      <DrinkGlass />
      <BarTools />
      <BrewBar steam={steam} calm={calm} />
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
