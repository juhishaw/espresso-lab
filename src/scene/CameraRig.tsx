/**
 * The camera. Each station has its own view and the camera glides there when the work
 * moves. You can always drag to orbit, and zoom with the buttons. Scrolling leaves it alone.
 */
import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useRef, type ComponentRef } from 'react';
import { MathUtils, Spherical, Vector3, type PerspectiveCamera } from 'three';
import { DRINKS } from '../model/drinks';
import { useAction, type Action } from '../store/director';
import { stepNow, useBrew } from '../store/useBrew';
import { useHost } from '../store/useHost';
import { useLab } from '../store/useLab';
import { useOrder } from '../store/useOrder';
import { pace } from '../store/useRelax';
import { useShop } from '../store/useShop';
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
  hello: { target: [0.7, 3.5, 0.8], radius: 21.1, theta: 0.02, phi: 1.4 },
  /** Him and the whole bar, to try things on. */
  shop: { target: [2.9, 3.3, 0], radius: 21, theta: 0.04, phi: 1.4 },
  /** Side on, so both the guest and the barista are in the frame. */
  guest: { target: [3.6, 3.1, 4], radius: 15.5, theta: 0.72, phi: 1.36 },
  order: { target: [2.9, 4, 4], radius: 23, theta: 0.98, phi: 1.36 },
  guestArt: { target: [26.6, 3.1, 4], radius: 15.5, theta: 0.72, phi: 1.36 },
  grinder: { target: [8.6, 2.9, 0.4], radius: 20, theta: 0.1, phi: 1.3 },
  tamp: { target: [4.4, 3.4, 0.6], radius: 18.5, theta: 0.05, phi: 1.3 },
  machine: { target: [-0.9, 2.8, 0], radius: 20, theta: 0.16, phi: 1.34 },
  shot: { target: [-1.2, 2.8, 0], radius: 18.5, theta: 0.16, phi: 1.36 },
  steam: { target: [0.2, 2.2, 0.3], radius: 12.5, theta: 0.1, phi: 1.18 },
  whisk: { target: [2.2, 2.4, 0.6], radius: 14, theta: 0.05, phi: 1.26 },
  syrups: { target: [13.4, 2.4, 0.4], radius: 16.5, theta: 0.05, phi: 1.3 },
  build: { target: [2.6, 2.5, 0.6], radius: 15.5, theta: -0.05, phi: 1.28 },
  art: { target: [25.7, 1.9, 0.8], radius: 11, theta: -0.05, phi: 0.7 },
  served: { target: [2.7, 2, 2.3], radius: 12, theta: -0.1, phi: 1 },
  artWait: { target: [25.7, 2.4, 0.6], radius: 14.5, theta: -0.05, phi: 1.2 },
  artServed: { target: [25.7, 1.7, 2.3], radius: 10.5, theta: -0.05, phi: 0.62 },
  /** The brew bar, and three close-ups of the hand grinder. */
  brew: { target: [38, 2.6, 0.4], radius: 18, theta: 0.04, phi: 1.3 },
  brewClose: { target: [36.8, 2.7, 0.8], radius: 17.5, theta: 0.08, phi: 1.24 },
  brewTall: { target: [36.4, 3.3, 0.7], radius: 19.5, theta: 0.08, phi: 1.28 },
  brewCup: { target: [39.4, 1.9, 1.2], radius: 13.5, theta: 0.06, phi: 1.2 },
  millJar: { target: [34.4, 1, 1.1], radius: 6, theta: 0.35, phi: 1.3 },
  millBeans: { target: [34.4, 2.2, 1.1], radius: 6.5, theta: 0.3, phi: 0.86 },
  millHand: { target: [34.8, 2.4, 0.9], radius: 13, theta: -0.35, phi: 1.24 },
} satisfies Record<string, View>;
const TALL = new Set(['chemex', 'v60', 'aeropress', 'coldbrew']);
const MILL = ['millHand', 'millBeans', 'millJar'] as const;

function useView(): keyof typeof VIEWS {
  const { station, frothing, built, drink, closeUp } = useOrder();
  const action: Action = useAction((s) => s.action);
  const phase = useLab((s) => s.phase);
  const spec = DRINKS[drink];
  const brew = useBrew();
  const dressing = useShop((s) => s.open);
  const arriving = useHost((s) => s.stage !== 'in');
  if (arriving) return 'hello';
  if (dressing && !brew.active && station === 'drink') return 'shop';
  if (brew.active) {
    const step = stepNow(brew);
    if (!step) return brew.step < 0 ? 'brew' : 'brewCup';
    if (step.act === 'grind') return brew.busy ? MILL[brew.shot]! : 'millHand';
    if (step.act === 'pull' || step.act === 'milk') return 'brewTall';
    return TALL.has(brew.method) || step.act === 'press' ? 'brewTall' : 'brewClose';
  }
  if (action === 'grind' || action === 'beans') return 'grinder';
  if (action === 'tamp') return 'tamp';
  if (action === 'lock') return 'machine';
  if (station === 'espresso') return phase === 'idle' ? 'machine' : 'shot';
  if (station === 'beans') return 'grinder';
  if (station === 'milk') return spec.temperature === 'cold' ? 'whisk' : frothing ? 'steam' : 'machine';
  if (station === 'flavour') return 'syrups';
  if (station === 'build') {
    const hasArt = spec.build.includes('art');
    // A close look at the cup as it is handed over, then up to the guest's face.
    if (built >= spec.build.length) return action === 'serve' || closeUp ? (hasArt ? 'artServed' : 'served') : hasArt ? 'guestArt' : 'guest';
    return action === 'art' ? 'art' : spec.build[built] === 'art' ? 'artWait' : 'build';
  }
  return 'order';
}

const ZOOM = { min: 4.5, max: 46 };
const TURN_LIMIT = 1.3;
export function CameraRig({ calm }: { calm: boolean }) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const { gl, scene } = useThree();
  const name = useView();
  const goal = useRef<{ target: Vector3; theta: number; phi: number; radius: number } | null>(null);
  const started = useRef(false);
  const s = useRef(new Spherical());
  const offset = useRef(new Vector3());

  // The stage has the picture to itself. Step back on a narrow one, until a 1.05:1 picture fits.
  const back = Math.max(0.86, (0.9 * size.height) / size.width);

  // Resizing wipes the canvas. Draw at once, so it never flashes empty.
  useLayoutEffect(() => {
    camera.updateProjectionMatrix();
    gl.render(scene, camera);
  }, [gl, scene, camera, size]);

  useEffect(() => {
    const v = VIEWS[name];
    const target = new Vector3(...(v.target as [number, number, number]));
    // Room for the guest's whole head. On the wide verdict page, also slide left to leave the words room.
    let radius = v.radius * back;
    if (name.startsWith('guest')) {
      const wide = size.width > size.height * 1.8;
      target.add(wide ? new Vector3(2.6, 1.15, -2.3) : new Vector3(-0.7, 1.75, 0.6));
      radius *= 1.42;
    }
    goal.current = { target, theta: v.theta, phi: v.phi, radius };
  }, [name, back, size]);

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
    const ease = calm || !started.current || c.target.distanceTo(g.target) > 30 ? 1 : 1 - Math.exp(-Math.min(dt, 0.05) * 2.6 * pace());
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
      enableZoom={false}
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
