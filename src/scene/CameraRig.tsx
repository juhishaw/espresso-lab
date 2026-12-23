/**
 * The camera. Each station has its own view and the camera glides there when the work
 * moves. You can always drag to orbit, scroll or pinch to zoom.
 */
import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, type ComponentRef } from 'react';
import { MathUtils, Spherical, Vector3, type PerspectiveCamera } from 'three';
import { DRINKS } from '../model/drinks';
import { useAction, type Action } from '../store/director';
import { stepNow, useBrew } from '../store/useBrew';
import { useHost } from '../store/useHost';
import { useLab } from '../store/useLab';
import { useOrder } from '../store/useOrder';
import { onCamera } from './cameraCommands';

interface View {
  target: [number, number, number];
  /** Distance, turn around the bar, and angle down from straight above. */
  radius: number;
  theta: number;
  phi: number;
}
const VIEWS = {
  /** Face to face, for the welcome. */
  hello: { target: [2.85, 6.3, -1.6], radius: 15.5, theta: 0.1, phi: 1.42 },
  /** Side on, so both the guest and the barista are in the frame. */
  guest: { target: [2.7, 5.5, 2.4], radius: 23, theta: 0.98, phi: 1.36 },
  guestArt: { target: [25.7, 5.5, 2.4], radius: 23, theta: 0.98, phi: 1.36 },
  grinder: { target: [6.6, 5.1, -0.4], radius: 23, theta: -0.12, phi: 1.2 },
  tamp: { target: [4.2, 5, -0.4], radius: 22.5, theta: 0.05, phi: 1.2 },
  machine: { target: [0, 5, -0.6], radius: 23, theta: 0.2, phi: 1.36 },
  shot: { target: [-1.3, 4.3, -0.4], radius: 18.5, theta: 0.22, phi: 1.36 },
  steam: { target: [-0.2, 2.7, -0.5], radius: 11.5, theta: 0.1, phi: 1.08 },
  whisk: { target: [1.8, 5, -0.4], radius: 22.5, theta: 0.05, phi: 1.24 },
  syrups: { target: [14.4, 5, -0.4], radius: 22.5, theta: 0.05, phi: 1.28 },
  build: { target: [2.7, 5, -0.4], radius: 22.5, theta: -0.05, phi: 1.26 },
  art: { target: [25.7, 1.9, 0.8], radius: 11, theta: -0.05, phi: 0.7 },
  served: { target: [2.7, 2, 2.3], radius: 12, theta: -0.1, phi: 1 },
  artWait: { target: [25.7, 4.8, -0.2], radius: 22, theta: -0.05, phi: 1.14 },
  artServed: { target: [25.7, 1.7, 2.3], radius: 10.5, theta: -0.05, phi: 0.62 },
  /** The brew bar, and three close-ups of the hand grinder. */
  brew: { target: [37.2, 5, -0.4], radius: 23.5, theta: 0.06, phi: 1.24 },
  brewClose: { target: [37.6, 2.5, 0.7], radius: 14, theta: 0.12, phi: 1.12 },
  brewTall: { target: [38, 3.1, 0.7], radius: 16.5, theta: 0.1, phi: 1.2 },
  brewCup: { target: [38.4, 1.8, 1], radius: 12.5, theta: 0.12, phi: 1.02 },
  millJar: { target: [34.4, 1, 1.1], radius: 6, theta: 0.35, phi: 1.3 },
  millBeans: { target: [34.4, 2.2, 1.1], radius: 6.5, theta: 0.3, phi: 0.86 },
  millHand: { target: [34.6, 1.7, 0.9], radius: 10, theta: -0.45, phi: 1.16 },
} satisfies Record<string, View>;
const MILL = ['millHand', 'millBeans', 'millJar'] as const;

function useView(): keyof typeof VIEWS {
  const { station, frothing, built, drink, closeUp } = useOrder();
  const action: Action = useAction((s) => s.action);
  const phase = useLab((s) => s.phase);
  const spec = DRINKS[drink];
  const brew = useBrew();
  const arriving = useHost((s) => s.stage !== 'in');
  if (arriving) return 'hello';
  if (brew.active) {
    const step = stepNow(brew);
    if (!step) return brew.step < 0 ? 'brew' : 'brewCup';
    if (step.act === 'grind') return brew.busy ? MILL[brew.shot]! : 'millHand';
    if (step.act === 'pull' || step.act === 'milk') return 'brewTall';
    return brew.method === 'chemex' || step.act === 'press' ? 'brewTall' : 'brewClose';
  }
  if (action === 'grind' || action === 'beans') return 'grinder';
  if (action === 'tamp') return 'tamp';
  if (action === 'lock') return 'machine';
  if (station === 'espresso') return phase === 'idle' ? 'machine' : 'shot';
  if (station === 'beans') return 'tamp';
  if (station === 'milk') return spec.temperature === 'cold' ? 'whisk' : frothing ? 'steam' : 'machine';
  if (station === 'flavour') return 'syrups';
  if (station === 'build') {
    const hasArt = spec.build.includes('art');
    // A close look at the cup as it is handed over, then up to the guest's face.
    if (built >= spec.build.length) return action === 'serve' || closeUp ? (hasArt ? 'artServed' : 'served') : hasArt ? 'guestArt' : 'guest';
    return action === 'art' ? 'art' : spec.build[built] === 'art' ? 'artWait' : 'build';
  }
  return 'guest';
}

const ZOOM = { min: 4.5, max: 46 };
const TURN_LIMIT = 1.3;
/** Height the dock and header usually take. The scene is centred in what is left. */
const DOCK = { wide: 215, narrow: 300 };
const HEADER = 40;

export function CameraRig({ calm }: { calm: boolean }) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const name = useView();
  const goal = useRef<{ target: Vector3; theta: number; phi: number; radius: number } | null>(null);
  const started = useRef(false);
  const s = useRef(new Spherical());
  const offset = useRef(new Vector3());

  // On a phone held sideways the dock is on the right instead (see .dock in index.css).
  const sideways = size.height <= 480 && size.width > size.height;
  const side = sideways ? size.width * 0.46 + 68 : 0;
  const dock = sideways ? 0 : Math.min(size.height * 0.5, size.width >= 1024 ? DOCK.wide : DOCK.narrow);
  const usable = size.height - dock - HEADER;
  // Step back until a 1.05:1 picture fits in the space the dock leaves free.
  const back = Math.max((size.height / usable) * 0.86, (1.05 * size.height * 0.86) / (size.width - side));

  useEffect(() => {
    camera.setViewOffset(size.width, size.height, side / 2, (dock - HEADER) / 2, size.width, size.height);
    camera.updateProjectionMatrix();
  }, [camera, size, side, dock]);

  useEffect(() => {
    const v = VIEWS[name];
    goal.current = { target: new Vector3(...(v.target as [number, number, number])), theta: v.theta, phi: v.phi, radius: v.radius * back };
  }, [name, back]);

  useEffect(
    () =>
      onCamera((command) => {
        const c = controls.current;
        if (!c) return;
        const now = s.current.setFromVector3(offset.current.copy(camera.position).sub(c.target));
        const from = goal.current ?? { target: c.target.clone(), theta: now.theta, phi: now.phi, radius: now.radius };
        goal.current = {
          ...from,
          theta: MathUtils.clamp(from.theta + (command === 'left' ? -0.35 : command === 'right' ? 0.35 : 0), -TURN_LIMIT, TURN_LIMIT),
          radius: MathUtils.clamp(from.radius * (command === 'in' ? 0.82 : command === 'out' ? 1.22 : 1), ZOOM.min, ZOOM.max),
        };
      }),
    [camera],
  );

  useFrame((_, dt) => {
    const c = controls.current;
    const g = goal.current;
    if (!c || !g) return;
    const now = s.current.setFromVector3(offset.current.copy(camera.position).sub(c.target));
    const ease = calm || !started.current || c.target.distanceTo(g.target) > 30 ? 1 : 1 - Math.exp(-Math.min(dt, 0.05) * 2.6);
    started.current = true;
    now.theta += (g.theta - now.theta) * ease;
    now.phi += (g.phi - now.phi) * ease;
    now.radius += (g.radius - now.radius) * ease;
    c.target.lerp(g.target, ease);
    camera.position.setFromSpherical(now).add(c.target);
    camera.lookAt(c.target);
    if (c.target.distanceTo(g.target) + Math.abs(g.theta - now.theta) + Math.abs(g.radius - now.radius) < 0.005) goal.current = null;
  });

  return (
    <OrbitControls
      ref={controls}
      enablePan={false}
      enableDamping={!calm}
      minDistance={ZOOM.min}
      maxDistance={ZOOM.max * 1.4}
      minPolarAngle={0.4}
      maxPolarAngle={1.5}
      minAzimuthAngle={-TURN_LIMIT}
      maxAzimuthAngle={TURN_LIMIT}
      onStart={() => (goal.current = null)}
    />
  );
}
