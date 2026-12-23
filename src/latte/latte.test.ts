import { describe, expect, it } from 'vitest';
import { GUIDES, pourAll, scoreGuide, type ShapeName } from './guides';
import { GRID, MilkSurface } from './milkSim';

const blob = pourAll([{ path: [[0, 0]], seconds: 7 }], GRID).field;
const area = (field: Float32Array) => field.reduce((sum, v) => sum + v, 0) / (GRID * GRID);

describe('guide scoring rewards technique', () => {
  it.each(Object.keys(GUIDES) as ShapeName[])('%s: ideal beats sloppy beats blob', (name) => {
    const { pours } = GUIDES[name];
    const wobble = (path: (typeof pours)[number]['path']) =>
      path.map(([x, y], i) => [x + 0.04 * Math.sin(i * 7 + 1), y + 0.04 * Math.cos(i * 5)] as const);
    const ideal = scoreGuide(pourAll(pours, GRID).field, name);
    const sloppy = scoreGuide(pourAll(pours.map((p) => ({ path: wobble(p.path), seconds: p.seconds * 1.08 })), GRID).field, name);
    const lazy = scoreGuide(blob, name);
    expect(ideal).toBeGreaterThanOrEqual(90);
    expect(sloppy).toBeGreaterThan(lazy);
    expect(sloppy).toBeLessThan(ideal);
    expect(lazy).toBeLessThan(55);
  });
});

describe('marbling', () => {
  it('an empty cup scores zero', () => expect(scoreGuide(new MilkSurface().field, 'heart')).toBe(0));

  it('a second pour pushes the first aside and leaves a line of crema between them', () => {
    const { field } = pourAll([{ path: [[0, 0]], seconds: 3 }, { path: [[0, 0]], seconds: 2 }], GRID);
    // Walk from the centre to the rim, counting milk/crema boundaries: milk, crema, milk, crema.
    let flips = 0;
    let milk = true;
    for (let col = GRID / 2; col < GRID; col++) {
      const now = field[(GRID / 2) * GRID + col]! > 0.5;
      if (now !== milk) flips++;
      milk = now;
    }
    expect(flips).toBe(3);
  });

  it('pouring longer covers more of the cup', () => {
    const short = pourAll([{ path: [[0, 0]], seconds: 2 }], GRID).field;
    expect(area(blob)).toBeGreaterThan(area(short) * 2);
  });
});
