/** Shared measurements for the scene. One unit is roughly 4 cm. */
import { clamp } from '../model/extraction';

export { clamp };
/** Glide towards a value at the same speed on every screen, fast or slow. */
export const damp = (from: number, to: number, rate: number, dt: number) => from + (to - from) * (1 - Math.exp(-rate * dt));

export const TRAY_TOP = 0.24;
export const SCALE_TOP = 0.54;

export const CUP = {
  base: SCALE_TOP,
  /** Thickness of the glass bottom. */
  floor: 0.18,
  innerRadius: 0.56,
  outerRadius: 0.62,
  height: 1.58,
};

/** Underside of the filter basket, where the stream begins. */
export const BASKET_Y = 3.12;

const HEIGHT_PER_GRAM = 0.0165;

/** Height of liquid (without crema) for a given yield. */
export const liquidHeight = (grams: number) => grams * HEIGHT_PER_GRAM;
/** Crema builds quickly at first, then levels off. */
export const cremaThickness = (grams: number) => 0.17 * (1 - Math.exp(-grams / 11));
/** World height of the coffee surface. */
export const surfaceY = (grams: number) =>
  CUP.base + CUP.floor + liquidHeight(grams) + cremaThickness(grams);

/** Hermite easing, same as GLSL smoothstep. */
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
