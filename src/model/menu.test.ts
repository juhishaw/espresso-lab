import { describe, expect, it } from 'vitest';
import { BEAN_IDS, BEANS } from './beans';
import { COLD, DRINK_IDS, DRINKS, HOT, layersOf } from './drinks';
import { DEFAULT_RECIPE, simulateShot } from './extraction';
import { noPumps } from './flavours';
import { freshMilk, guideWand, judgeMilk, MILK_IDS, stepMilk, type FrothMode } from './milk';
import { judgeShot } from './scoring';

const froth = (target: { min: number; max: number }, milk: (typeof MILK_IDS)[number], mode: FrothMode) => {
  let state = freshMilk();
  for (let i = 0; i < 60 * 60; i++) {
    const move = guideWand(state, target, mode);
    if (move === 'stop') break;
    state = stepMilk(state, milk, move, mode, 1 / 60);
  }
  return judgeMilk(state, target, mode);
};

describe('beans', () => {
  it.each(BEAN_IDS)("%s: the roaster's starting point is a god shot that tastes of the bean", (bean) => {
    const recipe = { ...DEFAULT_RECIPE, ...BEANS[bean].start, bean };
    const shot = judgeShot(simulateShot(recipe), recipe, 'x');
    expect(shot).toMatchObject({ verdict: 'balanced', godShot: true });
    for (const f of shot.notes.flavours) expect(BEANS[bean].flavours).toContain(f);
  });

  it('dark roasts extract more than light ones from the same recipe', () => {
    const extraction = (bean: 'sumatra' | 'ethiopia') => simulateShot({ ...DEFAULT_RECIPE, bean }).extraction;
    expect(extraction('sumatra')).toBeGreaterThan(extraction('ethiopia') + 0.02);
  });
});

describe('menu', () => {
  it('has at least five hot and five cold drinks', () => {
    expect(HOT.length).toBeGreaterThanOrEqual(5);
    expect(COLD.length).toBeGreaterThanOrEqual(5);
  });

  it.each(DRINK_IDS)('%s: every build step changes or keeps the glass, and it ends up with coffee', (id) => {
    const drink = DRINKS[id];
    const pumps = { ...noPumps(), ...drink.pumps };
    const at = (n: number) => layersOf(drink, n, { grams: 36, crema: [170, 100, 45] }, drink.foam ? 20 : 0, pumps);
    const volume = (n: number) => at(n).reduce((sum, l) => sum + l.ml, 0);
    for (let n = 1; n <= drink.build.length; n++) expect(volume(n)).toBeGreaterThanOrEqual(volume(n - 1));
    expect(at(drink.build.length).some((l) => l.kind === 'coffee' || l.kind === 'blend')).toBe(true);
    // Every cold drink has ice, and only drinks with milk have foam.
    expect(drink.build.includes('ice')).toBe(drink.temperature === 'cold');
    expect(drink.build.includes('foam') || drink.build.includes('art')).toBe(drink.milk > 0);
  });
});

describe('frother', () => {
  const targets = DRINK_IDS.flatMap((id) => (DRINKS[id].foam ? [[id, DRINKS[id]] as const] : []));
  it.each(targets)('%s: guided frothing is ideal with whole milk', (_, drink) => {
    expect(froth(drink.foam!, 'whole', drink.temperature === 'hot' ? 'steam' : 'cold')).toMatchObject({ tip: 'ideal', score: 100 });
  });
  it('almond milk struggles to reach cappuccino foam', () =>
    expect(froth(DRINKS.cappuccino.foam!, 'almond', 'steam').foam).toBeLessThan(froth(DRINKS.cappuccino.foam!, 'whole', 'steam').foam));
  it('steaming too long scalds the milk', () => {
    let s = freshMilk();
    for (let i = 0; i < 30 * 60; i++) s = stepMilk(s, 'whole', 'swirl', 'steam', 1 / 60);
    expect(judgeMilk(s, { min: 10, max: 20 }, 'steam').tip).toBe('scalded');
  });
});
