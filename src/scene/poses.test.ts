import { describe, expect, it } from 'vitest';
import { FLAVOUR_IDS } from '../model/flavours';
import { ACTIONS, CORNER, stage, type Action } from '../store/director';
import { METHOD_IDS, METHODS } from '../model/brew';
import { useBrew } from '../store/useBrew';
import { poseFor, sample } from './poses';

const ARM = 7.15;
const names = Object.keys(ACTIONS) as Action[];

describe('the barista', () => {
  it.each(names)('%s: hands stay within reach all the way through', (action) => {
    const length = Number.isFinite(ACTIONS[action]) ? ACTIONS[action] : 1;
    Object.assign(stage, { from: 0, corner: action === 'carry' ? CORNER.art : 0 });
    for (let target = 0; target < (action === 'pump' ? FLAVOUR_IDS.length : 1); target++)
      for (const rim of [1, 2.55]) {
        const { frames } = poseFor(action, rim, target);
        expect(frames.at(-1)!.t).toBeLessThanOrEqual(length + 1e-6);
        for (let t = 0; t <= length; t += 0.05) {
          const p = sample(frames, t);
          // Leaning forward gives the shoulders a little extra.
          expect(Math.hypot(p.right[0] - (p.x - 1.95), p.right[1] - 5.4, p.right[2] + 2.5), `right at ${t.toFixed(2)}s`).toBeLessThan(ARM);
          expect(Math.hypot(p.left[0] - (p.x + 1.95), p.left[1] - 5.4, p.left[2] + 2.5), `left at ${t.toFixed(2)}s`).toBeLessThan(ARM);
        }
      }
    Object.assign(stage, { from: 0, corner: 0 });
  });

  it('motion is continuous: no hand jumps between frames', () => {
    for (const action of names.filter((n) => Number.isFinite(ACTIONS[n]))) {
      const { frames } = poseFor(action, 2, 0);
      let last = sample(frames, 0);
      for (let t = 1 / 60; t <= ACTIONS[action]; t += 1 / 60) {
        const p = sample(frames, t);
        for (const i of [0, 1, 2] as const) expect(Math.abs(p.right[i] - last.right[i]), `${action} ${t}`).toBeLessThan(0.45);
        last = p;
      }
    }
  });
});

describe('the brew bar', () => {
  it.each(METHOD_IDS)('%s: every step is within reach', (method) => {
    METHODS[method].steps.forEach((step, i) => {
      useBrew.setState({ active: true, method, step: i, busy: true });
      const { frames, busy = [0, 0, 0] } = poseFor('hand', 1, 0);
      const length = step.seconds ?? 3;
      expect(frames.at(-1)!.t).toBeLessThanOrEqual(length + 1e-6);
      for (let t = 0; t <= length; t += 0.05) {
        const p = sample(frames, t);
        const extra = busy[0] + busy[1];
        expect(Math.hypot(p.right[0] - (p.x - 1.95), p.right[1] - 5.4, p.right[2] + 2.5) + extra, `${step.id} right at ${t.toFixed(2)}s`).toBeLessThan(ARM + 0.6);
        expect(Math.hypot(p.left[0] - (p.x + 1.95), p.left[1] - 5.4, p.left[2] + 2.5), `${step.id} left at ${t.toFixed(2)}s`).toBeLessThan(ARM);
      }
    });
    useBrew.setState({ active: false, step: -1, busy: false });
  });
});
