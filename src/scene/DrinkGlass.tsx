/** The drink you are building: glass, ice, and liquid in layers that rise as things go in. */
import { RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { CanvasTexture, Color, LatheGeometry, MeshStandardMaterial, SRGBColorSpace, Vector2, Vector3, type Group, type Mesh } from 'three';
import { ART_SIZE, advanceArt, artPour, paintArt } from '../latte/cupArt';
import { cremaColour } from '../model/coffeeColour';
import { DRINKS, layersOf, stack, type VesselId } from '../model/drinks';
import { CORNER, stage } from '../store/director';
import { live } from '../store/shotRunner';
import { useLab } from '../store/useLab';
import { useOrder } from '../store/useOrder';
import { edgeOpacity } from './glassMaterial';
import { NOISE_GLSL } from './noise';
import { hands, poseFor, SPOT } from './poses';
import { GLASS, radiusAt } from './vessels';

const MAX_LAYERS = 6;

/** One mesh fills the inside of the glass. The shader colours it by height and cuts it at the surface. */
export function liquidMaterial() {
  const uniforms = { uTops: { value: Array.from({ length: MAX_LAYERS }, () => 0) }, uColours: { value: Array.from({ length: MAX_LAYERS }, () => new Color()) }, uLevel: { value: 0 }, uSwirl: { value: 0 }, uTime: { value: 0 } };
  const material = new MeshStandardMaterial({ roughness: 0.35 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vShare; varying vec3 vPlace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvShare = uv.y; vPlace = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vShare; uniform float uTops[${MAX_LAYERS}]; uniform vec3 uColours[${MAX_LAYERS}]; uniform float uLevel, uSwirl, uTime; varying vec3 vPlace;\n${NOISE_GLSL}`)
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        if (vShare > uLevel) discard;
        // Tongues of one layer curling down into the next, while it is being poured.
        float curl = fbm(vPlace.xy * vec2(1.5, 1.1) + vec2(vPlace.z * 1.3, uTime * 0.25) + 1.6 * fbm(vPlace.zy * 1.2 - uTime * 0.12)) - 0.47;
        float height = vShare + curl * uSwirl;
        vec3 band = uColours[0];
        // Neighbouring layers bleed into each other a little, as they do in the glass.
        for (int i = 1; i < ${MAX_LAYERS}; i++) band = mix(band, uColours[i], smoothstep(-0.03 - uSwirl * 0.12, 0.03 + uSwirl * 0.12, height - uTops[i - 1]));
        diffuseColor.rgb = band;`,
      );
  };
  return { material, uniforms };
}

function liquidShape(vessel: VesselId) {
  const { floor, height } = GLASS[vessel];
  const rows = 48;
  const g = new LatheGeometry(Array.from({ length: rows + 1 }, (_, i) => new Vector2(radiusAt(vessel, i / rows) - 0.02, floor + (i / rows) * (height - floor))), 56);
  return g;
}

function glassShape(vessel: VesselId) {
  const { floor, height, inside, stem } = GLASS[vessel];
  const y = (share: number) => floor + share * (height - floor);
  const outer = inside.map(([s, r]) => new Vector2(r + 0.05, y(s)));
  const base = stem
    ? [[0.001, 0], [0.55, 0], [0.54, 0.04], [0.08, 0.1], [0.055, 0.5], [0.06, 1.02]].map(([r, h]) => new Vector2(r, h))
    : [new Vector2(0.001, 0), new Vector2(inside[1]![1] * 0.94, 0), new Vector2(inside[1]![1] + 0.03, 0.05)];
  return [...base, ...outer, ...inside.map(([s, r]) => new Vector2(r, y(s))).reverse(), new Vector2(0.001, floor)];
}

export function DrinkGlass() {
  const id = useOrder((s) => s.drink);
  const vessel = DRINKS[id].vessel;
  const { material, uniforms } = useMemo(liquidMaterial, []);
  useEffect(() => () => material.dispose(), [material]);
  const liquid = useMemo(() => liquidShape(vessel), [vessel]);
  const glass = useMemo(() => glassShape(vessel), [vessel]);
  useEffect(() => () => liquid.dispose(), [liquid]);
  const root = useRef<Group>(null);
  const body = useRef<Mesh>(null);
  const top = useRef<Mesh>(null);
  const ice = useRef<Group>(null);
  const shown = useRef<number[]>(Array.from({ length: MAX_LAYERS }, () => 0));
  const topMaterial = useMemo(() => new MeshStandardMaterial({ roughness: 0.45 }), []);
  const at = useMemo(() => new Vector3(), []);
  const art = useRef<Mesh>(null);
  const canvas = useMemo(() => {
    const el = document.createElement('canvas');
    el.width = el.height = ART_SIZE;
    const ctx = el.getContext('2d')!;
    const texture = new CanvasTexture(el);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
    return { ctx, image: ctx.createImageData(ART_SIZE, ART_SIZE), texture, version: -1 };
  }, []);

  useFrame((_, delta) => {
    if (!root.current || !body.current || !top.current || !ice.current) return;
    // The brew bar has its own cups.
    root.current.visible = stage.corner !== CORNER.brew;
    if (!root.current.visible) return;
    const dt = Math.min(delta, 0.05);
    const { built, pumps, milkState, drink: drinkId } = useOrder.getState();
    const drink = DRINKS[drinkId];
    const spec = GLASS[drink.vessel];
    const step = drink.build[built];
    const pose = poseFor(stage.action, spec.height, 0);
    // Fill during the pour, not after it.
    const pouring = step === stage.action && stage.time > (pose.pour?.[0] ?? 2.6);
    const layers = layersOf(drink, built + (pouring ? 1 : 0), { grams: live.shot.yield, crema: cremaColour(live.shot) }, milkState.foam, pumps);
    const iced = drink.build.includes('ice') && drink.vessel === 'highball' && built + (pouring ? 1 : 0) > 0;
    const bands = stack(layers, drink.vessel, iced);

    let level = 0;
    for (let i = 0; i < MAX_LAYERS; i++) {
      const band = bands[i];
      const wanted = band ? band.from + band.height : (bands.at(-1)?.from ?? 0) + (bands.at(-1)?.height ?? 0);
      shown.current[i]! += (wanted - shown.current[i]!) * (1 - Math.exp(-dt * 3.2));
      uniforms.uTops.value[i] = shown.current[i]!;
      level = Math.max(level, shown.current[i]!);
      const [r, g, b] = (band ?? bands.at(-1))?.layer.colour ?? [240, 230, 215];
      uniforms.uColours.value[i]!.setRGB(r / 255, g / 255, b / 255, SRGBColorSpace);
    }
    uniforms.uLevel.value = level;
    body.current.visible = top.current.visible = level > 0.005;
    const kind = layers.at(-1)?.kind;
    const clear = layers.length > 0 && layers.every((l) => l.kind === 'water' || l.kind === 'tonic' || l.kind === 'syrup');
    material.transparent = topMaterial.transparent = clear;
    material.opacity = topMaterial.opacity = clear ? 0.35 : 1;
    const radius = radiusAt(drink.vessel, level) - 0.02;
    top.current.position.y = spec.floor + level * (spec.height - spec.floor);
    // Foam domes slightly; liquid is flat.
    top.current.scale.set(radius, kind === 'foam' ? 0.09 : 0.004, radius);
    const last = layers.at(-1)?.colour;
    if (last) topMaterial.color.setRGB(last[0] / 255, last[1] / 255, last[2] / 255, SRGBColorSpace);

    if (art.current) {
      if (stage.action === 'art' && artPour.drawn) advanceArt((stage.time - 1) / 4.8);
      const artAt = drink.build.indexOf('art');
      art.current.visible = artPour.drawn && artAt >= 0 && (built > artAt || (step === 'art' && pouring));
      art.current.position.y = top.current.position.y + (kind === 'foam' ? 0.045 : 0.01);
      art.current.scale.setScalar(radius);
      top.current.visible &&= !art.current.visible;
      if (art.current.visible && canvas.version !== artPour.version) {
        canvas.version = artPour.version;
        paintArt(canvas.image, cremaColour(live.shot));
        canvas.ctx.putImageData(canvas.image, 0, 0);
        canvas.texture.needsUpdate = true;
      }
    }

    ice.current.visible = iced;
    ice.current.children.forEach((cube, i) => {
      const { y } = cube.userData as { y: number };
      // Falls, bounces once, settles.
      const fall = built > 0 ? 9 : Math.max(0, (stage.time - 1.25 - i * 0.07) / 0.3);
      cube.position.y = y + (fall < 1 ? (1 - fall * fall) * 2.2 : fall < 1.7 ? 0.22 * Math.sin(((fall - 1) / 0.7) * Math.PI) : 0);
      cube.visible = fall > 0;
    });

    // Being set down, or slid towards the guest.
    const placing = (stage.action === 'place' && stage.time < 1.1) || (stage.action === 'carry' && stage.time > 0.15 && stage.time < 2.3);
    at.fromArray(SPOT.drinkAt(stage.corner, stage.target));
    if (placing) at.set(hands.right[0] + 0.7, Math.max(0, hands.right[1] - 0.95), hands.right[2] - 0.15);
    if (built >= drink.build.length) at.z += 1.5;
    root.current.position.lerp(at, 1 - Math.exp(-dt * (placing ? 30 : 7)));
    drinkSpot.copy(root.current.position).setY(spec.floor + level * (spec.height - spec.floor));
  });

  const { handle } = GLASS[vessel];
  const glassMaterial = <meshStandardMaterial color="#f4f6f6" transparent roughness={0.04} envMapIntensity={2.4} depthWrite={false} onBeforeCompile={edgeOpacity} />;
  const cubes: [number, number, number, number][] = [[-0.16, 0.45, 0.1, 0.3], [0.17, 0.6, -0.12, 0.9], [-0.12, 1.02, -0.14, 1.4], [0.15, 1.16, 0.14, 0.2], [-0.15, 1.58, 0.12, 0.7], [0.13, 1.72, -0.12, 1.2], [-0.05, 2.12, 0, 0.5]];
  return (
    <group ref={root} position={SPOT.drink}>
      <mesh ref={body} geometry={liquid} material={material} visible={false} castShadow />
      <mesh ref={top} material={topMaterial} visible={false}><sphereGeometry args={[1, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      <mesh ref={art} rotation-x={-Math.PI / 2} visible={false}><circleGeometry args={[1, 56]} /><meshStandardMaterial map={canvas.texture} roughness={0.42} /></mesh>
      <group ref={ice} visible={false}>
        {cubes.map(([x, y, z, turn], i) => (
          <group key={i} position={[x, y, z]} rotation={[turn * 0.5, turn, turn * 0.3]} userData={{ y }}>
            <RoundedBox args={[0.42, 0.42, 0.42]} radius={0.06} smoothness={3} renderOrder={2}>
              <meshStandardMaterial color="#eef6f8" transparent opacity={0.42} roughness={0.08} envMapIntensity={2} depthWrite={false} />
            </RoundedBox>
          </group>
        ))}
      </group>
      <mesh key={vessel} renderOrder={4} castShadow><latheGeometry args={[glass, 64]} />{glassMaterial}</mesh>
      {handle && (
        <mesh renderOrder={4} position={[radiusAt(vessel, 0.6) + 0.03, handle.y, 0]} rotation-z={-Math.PI / 2}>
          <torusGeometry args={[handle.size, 0.045, 14, 32, Math.PI]} />
          {glassMaterial}
        </mesh>
      )}
    </group>
  );
}

/** Where the top of the drink is right now, for steam and poured liquid. */
export const drinkSpot = new Vector3(...SPOT.drink);

/** True once the shot has left the glass under the machine. */
export function shotIsPoured(): boolean {
  if (useLab.getState().phase !== 'done') return false;
  const { drink, built } = useOrder.getState();
  const at = DRINKS[drink].build.indexOf('espresso');
  return built > at || (built === at && stage.action === 'espresso');
}
