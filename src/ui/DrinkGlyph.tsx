/** A drink in cross-section. Used for the menu, the finished drink and the no-3D view. */
import { useId } from 'react';
import { stack, type Drink, type Layer, type VesselId } from '../model/drinks';
import { toCss } from '../model/coffeeColour';

/** Inside outline of each vessel on a 100 x 100 board, plus its handle or stem. */
const SHAPES: Record<VesselId, { inside: string; top: number; bottom: number; extra?: string }> = {
  demitasse: { inside: 'M32 52H68L65 78Q64 84 58 84H42Q36 84 35 78Z', top: 52, bottom: 84, extra: 'M67.500 58h4a6 6 0 0 1 0 14h-5' },
  cup: { inside: 'M22 40H78Q77 66 64 80Q61 84 56 84H44Q39 84 36 80Q23 66 22 40Z', top: 40, bottom: 84, extra: 'M77 47h5a8 8 0 0 1 0 18h-10' },
  tall: { inside: 'M30 20H70L66 80Q65.500 84 61 84H39Q34.500 84 34 80Z', top: 20, bottom: 84, extra: 'M69 34h6a7 7 0 0 1 7 7v14a7 7 0 0 1-7 7h-7.500' },
  highball: { inside: 'M31 10H69L66 81Q65.800 84 62 84H38Q34.200 84 34 81Z', top: 10, bottom: 84 },
  coupe: { inside: 'M20 26H80Q79 54 50 56Q21 54 20 26Z', top: 26, bottom: 56, extra: 'M50 56V84M36 84H64' },
};

const ICE = [[39, 74, 8], [54, 70, -12], [42, 56, -9], [55, 50, 14], [41, 38, 10], [54, 31, -8]] as const;

export function DrinkGlyph({ drink, layers, iced, className }: { drink: Drink; layers: Layer[]; iced: boolean; className?: string }) {
  const id = useId();
  const { inside, top, bottom, extra } = SHAPES[drink.vessel];
  const depth = bottom - top;
  return (
    <svg viewBox="14 6 74 82" className={className} aria-hidden="true">
      <clipPath id={id}><path d={inside} /></clipPath>
      <g clipPath={`url(#${id})`}>
        {stack(layers, drink.vessel, iced).map(({ layer, from, height }, i) => (
          <rect key={i} x="10" width="80" y={bottom - (from + height) * depth} height={height * depth + 0.4} fill={toCss(layer.colour)} opacity={layer.kind === 'water' || layer.kind === 'tonic' ? 0.35 : 1} />
        ))}
        {iced && drink.vessel === 'highball' && ICE.map(([x, y, turn]) => (
          <rect key={y} x={x - 6} y={y - 6} width="12" height="12" rx="1.500" transform={`rotate(${turn} ${x} ${y})`} fill="#fff" fillOpacity="0.2" stroke="#fff" strokeOpacity="0.45" strokeWidth="0.700" />
        ))}
      </g>
      <path d={inside} fill="none" stroke="var(--ink-soft)" strokeWidth="1.300" />
      {extra && <path d={extra} fill="none" stroke="var(--ink-soft)" strokeWidth="1.300" strokeLinecap="round" />}
    </svg>
  );
}
