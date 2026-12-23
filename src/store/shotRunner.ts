/**
 * Runs a shot in real time.
 *
 * Owns the clock (requestAnimationFrame) and steps the pure model at a fixed 60 Hz,
 * whatever the display refresh rate. It lives outside React and outside the 3D scene,
 * so the simulator still works when WebGL is not available.
 */
import { updateSound, stopSound } from '../audio/hiss';
import { createShot, shouldStop, stepShot, stopShot, type Recipe, type ShotState } from '../model/extraction';
import { judgeShot } from '../model/scoring';
import { perform } from './director';
import { useLab } from './useLab';
import { useRelax } from './useRelax';
import { useOrder } from './useOrder';

const STEP = 1 / 60;
const PUBLISH_EVERY = 0.1;

/** Raw per-frame state for the 3D scene. Read it inside useFrame, never render from it. */
export const live: { shot: ShotState; godShots: number } = {
  shot: createShot(),
  /** Counts up once per god shot. The confetti watches for changes. */
  godShots: 0,
};

let frame = 0;

export function startShot(): void {
  const { recipe, beginShot } = useLab.getState();
  // Nothing to get wrong in relax mode: it stops by itself at the right weight.
  const autoStop = useLab.getState().autoStop || useRelax.getState().on;
  cancelAnimationFrame(frame);
  live.shot = createShot();
  beginShot();

  let last = performance.now();
  let owed = 0;
  let sincePublish = 0;

  const tick = (now: number) => {
    // Cap the gap: after a background tab the shot resumes instead of leaping ahead.
    const elapsed = Math.min((now - last) / 1000, 0.1);
    last = now;
    owed += elapsed;
    sincePublish += elapsed;

    while (owed >= STEP) {
      live.shot = stepShot(live.shot, recipe, STEP);
      if (shouldStop(live.shot, recipe, autoStop)) live.shot = stopShot(live.shot);
      owed -= STEP;
    }

    updateSound(live.shot);
    if (live.shot.phase === 'finished') return finish(recipe);
    if (sincePublish >= PUBLISH_EVERY) {
      sincePublish = 0;
      useLab.getState().publish(live.shot);
      narrate(live.shot);
    }
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}

export function endShot(): void {
  live.shot = stopShot(live.shot);
}

function finish(recipe: Recipe): void {
  stopSound();
  const result = judgeShot(live.shot, recipe, new Date().toISOString());
  if (result.godShot) live.godShots++;
  useLab.getState().finishShot(live.shot, result);
  useOrder.getState().teach('shotDone');
  perform('idle');
}

/** Explains what the water is dissolving right now. */
function narrate(shot: ShotState): void {
  const sinceDrip = shot.firstDrip === null ? -1 : shot.time - shot.firstDrip;
  const lesson = sinceDrip < 0 ? 'wetting' : sinceDrip < 7 ? 'acids' : sinceDrip < 19 ? 'sugars' : 'bitters';
  if (useOrder.getState().lesson !== lesson) useOrder.getState().teach(lesson);
}
