/** The barista's body, sculpted ahead of time by `npm run sculpt`. Units match the scene: 1 is about 7.6 cm. */
import { blend, carve, ellipsoid, mirror, rod, sculpt, type MeshData, type Rgb3, type Sdf } from './sculpt';

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** sRGB hex to the linear values a mesh wants. */
const linear = (hex: string) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2) as Rgb3;
const SKIN = linear('#a9714e');
const LIPS = linear('#a8443f');
const BROW = linear('#1c120d');
const BLUSH = linear('#c0604a');
const mix = (c: Rgb3, to: Rgb3, t: number) => {
  for (const i of [0, 1, 2] as const) c[i] += (to[i] - c[i]) * t;
};

/** The shape under both the skin and the hair, so the two always fit: a rounded face that narrows to a small chin. */
const skull = blend(0.4, ellipsoid([0, 0.4, -0.16], [0.9, 0.98, 1.06]), ellipsoid([0, -0.28, 0.2], [0.68, 0.84, 0.74]), ellipsoid([0, -0.93, 0.54], [0.22, 0.18, 0.22]));

function head(): MeshData {
  let f = blend(0.35, skull, mirror(rod([0.47, -0.48, 0.05], [0.14, -0.9, 0.5], 0.18, 0.14)));
  f = blend(0.5, f, mirror(ellipsoid([0.36, -0.36, 0.52], [0.26, 0.28, 0.22])));
  // A shallow dip for the eyes. The eyeballs are separate so they can look around and blink.
  f = carve(0.22, f, mirror(ellipsoid([0.36, 0.06, 1.12], [0.26, 0.17, 0.24])));
  f = blend(0.16, f, rod([0, 0.22, 0.83], [0, -0.19, 1.0], 0.055, 0.08));
  f = blend(0.08, f, mirror(ellipsoid([0.075, -0.225, 0.965], [0.06, 0.05, 0.075])));
  f = blend(0.09, f, mirror(rod([0, -0.535, 0.93], [0.21, -0.55, 0.85], 0.042, 0.015)));
  f = blend(0.09, f, mirror(rod([0, -0.625, 0.92], [0.19, -0.58, 0.85], 0.056, 0.015)));
  const ear = carve(0.05, ellipsoid([0.96, -0.02, -0.12], [0.08, 0.25, 0.165]), ellipsoid([1.05, 0.03, -0.08], [0.07, 0.14, 0.085]));
  f = blend(0.07, f, mirror(ear));
  f = blend(0.2, f, rod([0, -0.6, -0.25], [0, -1.35, -0.33], 0.5, 0.5));

  const browLine = mirror(blend(0.03, rod([0.17, 0.35, 0.95], [0.4, 0.415, 0.86], 0.026, 0.03), rod([0.4, 0.415, 0.86], [0.63, 0.34, 0.68], 0.03, 0.008)));
  const lips = mirror(blend(0.03, rod([0, -0.54, 0.98], [0.25, -0.55, 0.88], 0.042, 0.01), rod([0, -0.625, 0.98], [0.23, -0.565, 0.88], 0.052, 0.01)));
  const seam = mirror(rod([0, -0.582, 0.98], [0.27, -0.55, 0.87], 0.006));
  const cheek = mirror(ellipsoid([0.46, -0.24, 0.82], [0.24, 0.17, 0.3]));
  return sculpt(f, [-1.2, -2, -1.6], [1.2, 1.65, 1.35], 0.035, (x, y, z) => {
    const c: Rgb3 = [...SKIN];
    mix(c, BLUSH, 0.42 * (1 - smooth(-0.15, 0.25, cheek(x, y, z))));
    mix(c, LIPS, 0.85 * (1 - smooth(0, 0.05, lips(x, y, z))));
    mix(c, BROW, 0.55 * (1 - smooth(0, 0.03, seam(x, y, z))));
    mix(c, BROW, 0.85 * (1 - smooth(0, 0.045, browLine(x, y, z))));
    return c;
  });
}

/** Belongs to the body, so it stays put while the head turns. */
const neck = () => sculpt(blend(0.2, rod([0, 5.4, -0.42], [0, 7.05, -0.28], 0.56, 0.5), rod([-0.9, 5.7, -0.4], [0.9, 5.7, -0.4], 0.3)), [-1.4, 4.7, -1.2], [1.4, 7.7, 0.5], 0.06);

/** Height of the hairline, going round from the forehead (0) past the ear (about 1.6) to the nape (pi). */
const HAIRLINE = [[0, 0.98], [0.5, 0.9], [0.85, 0.62], [1.15, 0.42], [1.38, -0.05], [1.5, 0.08], [1.7, 0.3], [1.95, 0], [2.3, -0.5], [Math.PI, -0.62]] as const;
const hairline = (turn: number) => {
  const i = Math.max(1, HAIRLINE.findIndex(([at]) => at >= turn));
  const [[a, from], [b, to]] = [HAIRLINE[i - 1]!, HAIRLINE[i]!];
  return from + (to - from) * smooth(a, b, turn);
};

/** Hair grows out of the skull: it dips under the skin at the hairline and reaches full depth soon after. */
function hair(style: 'bun' | 'short' | 'long'): MeshData {
  const base = blend(0.3, skull, rod([0, -0.3, -0.45], [0, -1, -0.42], 0.52, 0.5));
  const depth = { bun: 0.15, short: 0.15, long: 0.19 }[style];
  const cover: Sdf = (x, y, z) => {
    const turn = Math.atan2(Math.abs(x), z);
    // Long hair falls over the ears instead of going round them.
    const inside = y - hairline(turn) + (style === 'long' ? smooth(1, 1.4, turn) : 0);
    const top = style === 'short' ? 0.16 * smooth(0.7, 1.3, y) * smooth(-0.9, 0.4, z) : 0;
    return base(x, y, z) + 0.09 - (depth * (0.75 + 0.25 * smooth(0.1, 0.5, inside)) + 0.09 + top) * smooth(-0.05, 0.09, inside);
  };
  // Combed grooves: towards the bun, over from a side parting, or down from the crown.
  const comb: Sdf = (x, y, z) => {
    const at = style === 'bun' ? Math.atan2(x, (y - 0.75) * 0.94 + (z + 1.2) * 0.34) * 9 : style === 'short' ? z * 7 + x * 2.5 : Math.atan2(x + 0.25, z + 0.1) * 9;
    return 0.016 * Math.sin(at * 2.3 + y) + 0.011 * Math.sin(at * 5.1 + 1.3 * y + 2);
  };
  let f: Sdf = cover;
  if (style === 'bun') {
    // Full bun, a side-swept fringe, and a loose lock in front of each ear.
    f = blend(0.06, f, ellipsoid([0, 1.12, -1.3], [0.52, 0.5, 0.46]));
    f = blend(0.16, f, blend(0.12, rod([-0.3, 1.22, 0.72], [0.35, 1.0, 0.92], 0.13, 0.12), rod([0.35, 1.0, 0.92], [0.82, 0.42, 0.56], 0.12, 0.06)));
    f = blend(0.08, f, mirror(blend(0.08, rod([0.86, 0.42, 0.42], [0.88, -0.1, 0.36], 0.065, 0.05), rod([0.88, -0.1, 0.36], [0.8, -0.55, 0.42], 0.05, 0.02))));
  }
  if (style === 'short') f = blend(0.25, f, rod([-0.42, 1.36, 0.42], [0.42, 1.4, 0.36], 0.2, 0.16));
  if (style === 'long') {
    const lock = mirror(blend(0.2, rod([0.72, 0.75, -0.05], [0.9, -0.35, -0.2], 0.26, 0.25), rod([0.9, -0.35, -0.2], [0.84, -1.5, -0.32], 0.25, 0.2)));
    f = blend(0.45, f, lock, carve(0.15, ellipsoid([0, -0.5, -0.72], [0.98, 1.6, 0.56]), ellipsoid([0, -0.6, 0.15], [0.6, 1.6, 0.6])));
  }
  return sculpt((x, y, z) => f(x, y, z) + comb(x, y, z), [-1.35, style === 'long' ? -2.4 : -1.3, -1.85], [1.35, 1.85, 1.3], 0.045);
}

const trunk = blend(
  0.75,
  ellipsoid([0, 4.15, -0.05], [1.58, 1.95, 0.98]),
  ellipsoid([0, 1.5, 0], [1.16, 2.5, 0.84]),
  ellipsoid([0, -1.6, 0], [1.75, 2.1, 1.15]),
  rod([-1.6, 5.5, -0.15], [1.6, 5.5, -0.15], 0.52),
  rod([0, 5.45, -0.3], [0, 6.0, -0.4], 0.78, 0.56),
);

function shirt(): MeshData {
  // Soft folds, stronger near the waist and under the arms.
  const folds: Sdf = (x, y, z) =>
    0.035 * Math.sin(y * 3.1 + Math.sin(x * 2.3) * 1.6 + z) * smooth(5.8, 3, y) + 0.02 * Math.sin(x * 4.4 + y * 1.7);
  return sculpt((x, y, z) => trunk(x, y, z) + folds(x, y, z), [-2.7, -3, -1.6], [2.7, 7.1, 1.5], 0.1);
}

function apron(): MeshData {
  const width = (y: number) => 1.02 + 0.85 * smooth(3.4, 1.9, y);
  const cloth: Sdf = (x, y, z) => {
    // Reaches in behind the shirt: cloth thinner than a grid cell would come out full of holes.
    const shell = Math.abs(trunk(x, y, z) + 0.03 - 0.02 * Math.sin(x * 3.2 + y * 0.5)) - 0.18;
    return Math.max(shell, y - 4.75, Math.abs(x) - width(y), 0.1 - z);
  };
  const straps = mirror(blend(0.05, rod([0.86, 4.65, 0.98], [0.82, 5.6, 0.72], 0.07), rod([0.82, 5.6, 0.78], [0.72, 6.25, 0.1], 0.07)));
  return sculpt((x, y, z) => Math.min(cloth(x, y, z), straps(x, y, z)), [-2.1, -3, -0.2], [2.1, 6.6, 1.6], 0.08);
}

/** The wrist is at the origin and the hand reaches down -y, palm towards +x. `curl` 1 is a grip, 0 lies open. */
function hand(curl: number): MeshData {
  let f = blend(0.18, ellipsoid([0.02, -0.46, 0], [0.16, 0.42, 0.34]), rod([0, 0.62, 0], [0, -0.25, 0], 0.215, 0.2));
  [-0.25, -0.085, 0.085, 0.24].forEach((z, i) => {
    const long = [0.8, 0.96, 1, 0.86][i]!;
    let at: [number, number, number] = [0, -0.76, z];
    // Each joint bends a little further round towards the palm.
    [0.36, 0.27, 0.2].forEach((length, joint) => {
      const bend = (joint + 1) * (0.14 + curl * 0.62);
      const next: [number, number, number] = [at[0] + Math.sin(bend) * length * long, at[1] - Math.cos(bend) * length * long, at[2] * (curl ? 0.96 : 1.04)];
      f = blend(joint ? 0.03 : 0.07, f, rod(at, next, 0.095 - joint * 0.008, 0.088 - joint * 0.009));
      at = next;
    });
  });
  const tip: [number, number, number] = curl ? [0.42, -0.82, 0.24] : [0.2, -0.86, 0.56];
  const knuckle: [number, number, number] = curl ? [0.28, -0.52, 0.4] : [0.14, -0.55, 0.46];
  f = blend(0.09, f, blend(0.05, rod([0.05, -0.24, 0.24], knuckle, 0.12, 0.095), rod(knuckle, tip, 0.095, 0.078)));
  return sculpt(f, [-0.4, -1.75, -0.5], [0.95, 0.95, 0.8], 0.04);
}

export const buildFigure = () => ({ head: head(), neck: neck(), hair: hair('bun'), hairShort: hair('short'), hairLong: hair('long'), shirt: shirt(), apron: apron(), grip: hand(1), open: hand(0) });
export type FigureData = ReturnType<typeof buildFigure>;
