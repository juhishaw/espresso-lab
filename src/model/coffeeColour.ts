/**
 * What the coffee looks like. Shared by the 3D scene, the 2D fallback and latte art,
 * so it has no Three.js dependency. Colours are plain sRGB triples, 0..255.
 */
import { clamp, type ShotState } from './extraction';

export type Rgb = readonly [number, number, number];

const DARK: Rgb = [84, 40, 16];
const HAZEL: Rgb = [176, 104, 44];
const BLONDE: Rgb = [220, 178, 108];

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** 0 = dark, 0.5 = hazelnut, 1 = blonde. */
const ramp = (t: number): Rgb => (t < 0.5 ? mix(DARK, HAZEL, t * 2) : mix(HAZEL, BLONDE, t * 2 - 1));

/** The stream starts syrupy and dark, then "blondes" as the puck runs out of flavour. */
export function streamColour(shot: ShotState): Rgb {
  const washedOut = clamp((shot.extraction - 0.05) / 0.17, 0, 1);
  const thin = clamp((shot.flow - 1.8) / 3, 0, 0.35);
  return ramp(clamp(washedOut * 0.85 + thin, 0, 1));
}

/** Crema records the whole shot: rushed shots are pale, choked ones are dark. */
export function cremaColour(shot: ShotState): Rgb {
  const flowing = shot.time - (shot.firstDrip ?? shot.time);
  const averageFlow = flowing > 0.5 ? shot.yield / flowing : 1;
  return ramp(clamp(0.18 + (averageFlow - 0.75) * 0.32, 0.05, 1));
}

export const toCss = ([r, g, bl]: Rgb) => `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(bl)})`;
