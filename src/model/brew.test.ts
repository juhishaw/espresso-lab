import { describe, expect, it } from 'vitest';
import { blendOf, GRADES, judgeBrew, METHOD_IDS, METHODS, SPICE_IDS } from './brew';

const ideal = (id: (typeof METHOD_IDS)[number]) => Object.fromEntries(METHODS[id].steps.flatMap((s) => (s.run ? [[s.id, s.run.target]] : [])));

describe.each(METHOD_IDS)('%s', (id) => {
  const { grade, steps } = METHODS[id];
  it('has steps that can be played: each has a length, a target or a choice', () => {
    expect(new Set(steps.map((s) => s.id)).size).toBe(steps.length);
    for (const s of steps) expect([s.seconds, s.run, s.pick].filter(Boolean), s.id).toHaveLength(1);
    for (const { run, act } of steps) if (run && act !== 'grind') expect(run.max).toBeGreaterThan(run.target + run.slack);
    expect(steps[0]!.act).toBe('grind');
  });
  it('scores 100 when followed exactly', () => expect(judgeBrew(id, grade, ideal(id))).toEqual({ score: 100, tip: null }));
  it('loses marks the further the grind is off', () => {
    const scores = GRADES.map((_, g) => [Math.abs(g - grade), judgeBrew(id, g, ideal(id)).score] as const).sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < scores.length; i++) if (scores[i]![0] > scores[i - 1]![0]) expect(scores[i]![1]).toBeLessThan(scores[i - 1]![1]);
  });
  it('names the step that went wrong', () => {
    for (const { id: step, act, run } of steps) {
      if (!run || act === 'grind') continue;
      const low = judgeBrew(id, grade, { ...ideal(id), [step]: run.from ?? 0 });
      const high = judgeBrew(id, grade, { ...ideal(id), [step]: run.max });
      expect(low.tip).toBe(run.under);
      expect(high.tip).toBe(run.over);
      expect(Math.max(low.score, high.score)).toBeLessThan(100);
    }
  });
});

it('every spice and every pair makes a blend with its own name, in any order', () => {
  const names = SPICE_IDS.flatMap((a, i) => [blendOf([a])!.name.en, ...SPICE_IDS.slice(i + 1).map((c) => (expect(blendOf([c, a])).toEqual(blendOf([a, c])), blendOf([a, c])!.name.en))]);
  expect(new Set(names).size).toBe(10);
  expect(blendOf([])).toBeNull();
});
