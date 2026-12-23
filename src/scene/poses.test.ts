import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FLAVOUR_IDS } from '../model/flavours';
import { ACTIONS, CORNER, stage, type Action } from '../store/director';
import { buildFigure } from './figure';
import { poseFor, sample } from './poses';

const ARM = 7.15;
const names = Object.keys(ACTIONS) as Action[];

describe('the sculpture', () => {
  it('every part is a sound mesh, and barista.bin is up to date (npm run sculpt)', () => {
    const figure = buildFigure();
    const saved = new DataView(Uint8Array.from(readFileSync('public/barista.bin')).buffer);
    const header = JSON.parse(new TextDecoder().decode(new Uint8Array(saved.buffer, 4, saved.getUint32(0, true))));
    for (const [name, mesh] of Object.entries(figure)) {
      expect(mesh.index.length / 3, name).toBeGreaterThan(500);
      expect(mesh.index.reduce((a, b) => Math.max(a, b), 0), name).toBeLessThan(mesh.position.length / 3);
      expect(mesh.index.includes(4294967295), `${name} has a torn surface`).toBe(false);
      expect(mesh.position.every(Number.isFinite), name).toBe(true);
      expect([header[name].position[1], header[name].index[1]], `${name} is stale`).toEqual([mesh.position.length, mesh.index.length]);
    }
  });
});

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
