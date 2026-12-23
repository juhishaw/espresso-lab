import { describe, expect, it } from 'vitest';
import { createShot, DEFAULT_RECIPE, RECIPE_LIMITS, simulateShot, stepShot, stopShot, type Recipe } from './extraction';
import { judgeShot } from './scoring';

const recipe = (over: Partial<Recipe> = {}): Recipe => ({ ...DEFAULT_RECIPE, grind: 300, ...over });
const pull = (over: Partial<Recipe> = {}) => judgeShot(simulateShot(recipe(over)), recipe(over), 'test');

describe('textbook shots', () => {
  it('the reference recipe is a god shot', () => {
    const shot = pull();
    expect(shot.verdict).toBe('balanced');
    expect(shot.godShot).toBe(true);
    expect(shot.score).toBeGreaterThanOrEqual(95);
    expect(shot.tip).toBe('perfect');
  });

  it('the default recipe is a near miss that asks for a finer grind', () => {
    const shot = judgeShot(simulateShot(DEFAULT_RECIPE), DEFAULT_RECIPE, 'test');
    expect(shot.verdict).toBe('under');
    expect(shot.tip).toBe('finer');
    expect(shot.score).toBeGreaterThan(50);
  });

  it('coarse is a sour gusher, fine is a bitter choke', () => {
    expect(pull({ grind: 450 })).toMatchObject({ verdict: 'under', tip: 'finer' });
    expect(pull({ grind: 240, preInfusion: true })).toMatchObject({ verdict: 'over', tip: 'coarser' });
  });
});

describe('each control pushes the shot the way a barista expects', () => {
  it('finer grind: slower and more extracted', () => {
    const [fine, coarse] = [pull({ grind: 280 }), pull({ grind: 340 })];
    expect(fine.time).toBeGreaterThan(coarse.time);
    expect(fine.extraction).toBeGreaterThan(coarse.extraction);
  });
  it('bigger dose: slower', () => expect(pull({ dose: 21 }).time).toBeGreaterThan(pull({ dose: 16 }).time));
  it('hotter water: more extracted', () =>
    expect(pull({ temperature: 96 }).extraction).toBeGreaterThan(pull({ temperature: 88 }).extraction));
  it('more pressure: faster', () => expect(pull({ pressure: 12 }).time).toBeLessThan(pull({ pressure: 6 }).time));
  it('pre-infusion delays the first drop', () =>
    expect(simulateShot(recipe({ preInfusion: true })).firstDrip!).toBeGreaterThan(simulateShot(recipe()).firstDrip!));
});

describe('the simulation is well behaved', () => {
  it('every corner of the slider space finishes with sane numbers', () => {
    const L = RECIPE_LIMITS;
    for (const grind of [L.grind.min, L.grind.max])
      for (const dose of [L.dose.min, L.dose.max])
        for (const temperature of [L.temperature.min, L.temperature.max])
          for (const pressure of [L.pressure.min, L.pressure.max])
            for (const preInfusion of [true, false])
              for (const stopAtTarget of [true, false]) {
                const s = simulateShot({ bean: 'colombia', grind, dose, temperature, pressure, preInfusion }, stopAtTarget);
                expect(s.time).toBeLessThanOrEqual(60.1);
                expect(s.extraction).toBeGreaterThan(0.03);
                expect(s.extraction).toBeLessThan(0.28);
                expect(s.yield / dose).toBeLessThan(3.3);
              }
  });

  it('does not depend on frame rate', () => {
    const [a, b] = [simulateShot(recipe(), true, 1 / 120), simulateShot(recipe(), true, 1 / 30)];
    expect(Math.abs(a.time - b.time)).toBeLessThan(0.3);
    expect(Math.abs(a.extraction - b.extraction)).toBeLessThan(0.003);
  });

  it('auto-stop allows for the after-drip and lands on 1:2', () => expect(pull().ratio).toBeCloseTo(2, 1));

  it('survives being stopped immediately', () => {
    let s = stopShot(stepShot(createShot(), recipe(), 1 / 60));
    while (s.phase !== 'finished') s = stepShot(s, recipe(), 1 / 60);
    const result = judgeShot(s, recipe(), 'x');
    expect(result.yield).toBe(0);
    expect(result.tds).toBe(0);
    expect(result.tip).toBe('stopLater');
  });

  it('has many winning recipes, not just one', () => {
    let wins = 0;
    let total = 0;
    for (let grind = 200; grind <= 480; grind += 10)
      for (const dose of [15, 18, 21])
        for (const temperature of [90, 93, 95])
          for (const pressure of [7, 9, 11])
            for (const preInfusion of [true, false]) {
              total++;
              if (pull({ grind, dose, temperature, pressure, preInfusion }).godShot) wins++;
            }
    expect(wins).toBeGreaterThan(30);
    expect(wins / total).toBeLessThan(0.25);
  });
});
