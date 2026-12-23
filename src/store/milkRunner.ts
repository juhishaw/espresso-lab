/** Runs the frother in real time, the way shotRunner runs a shot. */
import { DRINKS } from '../model/drinks';
import { freshMilk, guideWand, judgeMilk, MILK_TEMPERATURE, stepMilk, type FrothMode, type MilkState, type Wand } from '../model/milk';
import { perform } from './director';
import { useOrder } from './useOrder';

const STEP = 1 / 60;
const PUBLISH_EVERY = 0.1;
const LONGEST = 60;

/** Raw per-frame state for the 3D pitcher. */
export const liveMilk: { state: MilkState; wand: Wand } = { state: freshMilk(), wand: 'stretch' };

let frame = 0;

export const frothMode = (): FrothMode => (DRINKS[useOrder.getState().drink].temperature === 'hot' ? 'steam' : 'cold');

export function startFroth(): void {
  const mode = frothMode();
  const { drink } = useOrder.getState();
  const target = DRINKS[drink].foam!;
  cancelAnimationFrame(frame);
  liveMilk.state = freshMilk();
  liveMilk.wand = 'stretch';
  useOrder.setState({ milkState: liveMilk.state, milkResult: null, frothing: true, wand: 'stretch', built: 0, lesson: mode === 'cold' ? 'coldFoam' : 'stretch' });
  perform(mode === 'cold' ? 'whisk' : 'steam');

  let last = performance.now();
  let owed = 0;
  let sincePublish = 0;
  const tick = (now: number) => {
    const elapsed = Math.min((now - last) / 1000, 0.1);
    last = now;
    owed += elapsed;
    sincePublish += elapsed;
    const { milk, assisted } = useOrder.getState();
    while (owed >= STEP) {
      owed -= STEP;
      if (assisted) {
        const move = guideWand(liveMilk.state, target, mode);
        if (move === 'stop') return stopFroth();
        if (move !== liveMilk.wand) setWand(move);
      }
      liveMilk.state = stepMilk(liveMilk.state, milk, liveMilk.wand, mode, STEP);
    }
    if (liveMilk.state.temperature >= MILK_TEMPERATURE.limit || liveMilk.state.time > LONGEST) return stopFroth();
    if (sincePublish >= PUBLISH_EVERY) {
      sincePublish = 0;
      useOrder.setState({ milkState: liveMilk.state });
    }
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}

export function setWand(wand: Wand): void {
  liveMilk.wand = wand;
  useOrder.setState({ wand, lesson: frothMode() === 'cold' ? 'coldFoam' : wand });
}

export function stopFroth(): void {
  cancelAnimationFrame(frame);
  const { drink } = useOrder.getState();
  useOrder.setState({
    frothing: false,
    milkState: liveMilk.state,
    milkResult: judgeMilk(liveMilk.state, DRINKS[drink].foam!, frothMode()),
    lesson: 'milkDone',
  });
  perform('idle');
}
