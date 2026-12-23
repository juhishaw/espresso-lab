/** Runs a hand brew, one step at a time, for you or on auto-pilot. */
import { create } from 'zustand';
import { chime, foley, quiet } from '../audio/foley';
import { judgeBrew, MAX_SPICES, METHOD_IDS, METHODS, SPICE_IDS, type Brewed, type MethodId, type SpiceId, type Step } from '../model/brew';
import { clamp } from '../model/extraction';
import { CORNER, perform, stage } from './director';
import { useHost } from './useHost';
import { useLab } from './useLab';
import { pace } from './useRelax';

interface BrewState {
  /** At the brew bar rather than the espresso bar. */
  active: boolean;
  method: MethodId;
  /** The step you are on, or -1 while choosing a brewer. */
  step: number;
  auto: boolean;
  grade: number;
  /** A step is playing. */
  busy: boolean;
  /** Reading on the scale or timer, a few times a second. */
  value: number;
  /** Which of the three grinder close-ups the camera is on. */
  shot: number;
  values: Record<string, number>;
  spices: SpiceId[];
  result: Brewed | null;
}
export const useBrew = create<BrewState>()(() => ({
  active: false, method: 'filter', step: -1, auto: false, grade: 2, busy: false, value: 0, shot: 0, values: {}, spices: [], result: null,
}));

/** The same thing for the scene, every frame. */
export const live = { value: 0, time: 0, flowing: false };

/** Time for a hand to arrive before anything flows. */
export const LEAD = 1.1;
/** Auto-pilot leaves time to read each step. */
const PAUSE = 2.6;
/** Time to enjoy a finished cup before the next one, when you are only watching. */
const SAVOUR = 9;

export const stepNow = (s = useBrew.getState()): Step | undefined => METHODS[s.method].steps[s.step];
export const brewDone = (s = useBrew.getState()) => s.step >= METHODS[s.method].steps.length;

/** How far a step has got: 0 not started, 1 as it should be, above 1 too much. */
export function progress(id: string): number {
  const s = useBrew.getState();
  const { steps } = METHODS[s.method];
  const at = steps.findIndex((x) => x.id === id);
  const step = steps[at];
  if (!step || s.step < at) return 0;
  const { run } = step;
  if (step.pick) return s.step > at ? 1 : 0;
  if (run) return (s.step > at ? (s.values[id] ?? 0) : s.busy ? live.value : (run.from ?? 0)) / run.target;
  return s.step > at ? 1 : s.busy ? clamp(live.time / step.seconds!, 0, 1) : 0;
}

let frame = 0;
function loop(tick: (dt: number) => boolean): void {
  cancelAnimationFrame(frame);
  let last = performance.now();
  const next = (now: number) => {
    const dt = Math.min((now - last) / 1000, 0.1) * pace();
    last = now;
    if (tick(dt)) frame = requestAnimationFrame(next);
  };
  frame = requestAnimationFrame(next);
}

const hold = () => {
  cancelAnimationFrame(frame);
  live.flowing = false;
  quiet();
};

/** When a pinch of spice leaves the fingers, and when the hand is back. */
export const DROP = 0.8;
const PINCH = 1.9;
/** Drop a spice in, or pick it back out. */
export function toggleSpice(id: SpiceId): void {
  const s = useBrew.getState();
  if (s.busy || stepNow(s)?.act !== 'spice') return;
  if (s.spices.includes(id)) return useBrew.setState({ spices: s.spices.filter((x) => x !== id) });
  if (s.spices.length >= MAX_SPICES) return;
  Object.assign(live, { value: 0, time: 0, flowing: false });
  useBrew.setState({ busy: true, spices: [...s.spices, id] });
  perform('hand');
  loop((dt) => {
    const before = live.time;
    live.time += dt;
    if (before < DROP + 0.3 && live.time >= DROP + 0.3) chime();
    if (live.time < PINCH) return true;
    useBrew.setState({ busy: false });
    perform('hand');
    if (useBrew.getState().auto) autoNext();
    return false;
  });
}

/** Do the step you are on. */
export function startStep(): void {
  const step = stepNow();
  if (!step || useBrew.getState().busy) return;
  if (step.pick) {
    // Auto-pilot has its own favourite. You can move on with or without one.
    const { auto, spices, method } = useBrew.getState();
    if (auto && !spices.length) return toggleSpice(useHost.getState().chill ? SPICE_IDS[Math.floor(Math.random() * SPICE_IDS.length)]! : METHODS[method].spice);
    useBrew.setState((s) => ({ step: s.step + 1 }));
    if (auto) autoNext();
    return;
  }
  const { run } = step;
  Object.assign(live, { value: run?.from ?? 0, time: 0, flowing: false });
  useBrew.setState({ busy: true, value: live.value, shot: 0 });
  perform('hand');
  let told = 0;
  loop((dt) => {
    live.time += dt;
    const t = live.time;
    if (run) {
      const going = t > LEAD + (run.delay ?? 0);
      if (going) live.value = Math.min(run.max, live.value + run.rate * dt);
      live.flowing = going;
      if (t - told > 0.1) {
        told = t;
        useBrew.setState({ value: live.value, shot: Math.floor(t / 3.6) % 3 });
      }
      if ((useBrew.getState().auto && live.value >= run.target) || live.value >= run.max) return finishStep(), false;
    } else {
      live.flowing = t > LEAD + 0.2 && t < step.seconds! - 1.1;
      if (t >= step.seconds!) return finishStep(), false;
    }
    foley(step.act, live.flowing, dt);
    return true;
  });
}

/** Stop pouring, take it off the heat, or end the wait. */
export function finishStep(): void {
  const s = useBrew.getState();
  const step = stepNow(s);
  if (!step || !s.busy) return;
  hold();
  chime();
  const values = step.run ? { ...s.values, [step.id]: live.value } : s.values;
  const last = s.step + 1 >= METHODS[s.method].steps.length;
  useBrew.setState({ busy: false, step: s.step + 1, values, value: live.value, result: last ? judgeBrew(s.method, s.grade, values) : null });
  Object.assign(live, { value: 0, time: 0 });
  perform('hand');
  if (s.auto && !last) autoNext();
  if (last && useHost.getState().chill) after(SAVOUR, nextCup);
}

function after(seconds: number, then: () => void): void {
  let wait = 0;
  loop((dt) => {
    wait += dt;
    if (wait < seconds) return true;
    then();
    return false;
  });
}
const autoNext = () => after(PAUSE, startStep);

function nextCup(): void {
  const { method } = useBrew.getState();
  chooseMethod(METHOD_IDS[(METHOD_IDS.indexOf(method) + 1) % METHOD_IDS.length]!);
  beginBrew(true);
}
/** Sit back: the barista works through the brewers until you say otherwise. */
export function startChill(): void {
  if (!useBrew.getState().active) openBrewBar();
  useHost.setState({ stage: 'in', chill: true });
  beginBrew(true);
}

export function setAuto(auto: boolean): void {
  if (!auto) useHost.setState({ chill: false });
  useBrew.setState({ auto });
  const { busy, step, method } = useBrew.getState();
  if (auto) {
    // The barista always sets the grinder right.
    if (step === 0 && !busy) useBrew.setState({ grade: METHODS[method].grade });
    if (step >= 0 && !busy && !brewDone()) autoNext();
  } else if (!busy) hold();
}

export function chooseMethod(method: MethodId): void {
  hold();
  useBrew.setState({ method, step: -1, busy: false, values: {}, spices: [], value: 0, result: null });
}

export function beginBrew(auto: boolean): void {
  hold();
  const { method } = useBrew.getState();
  useLab.getState().setRecipe({ bean: METHODS[method].bean });
  useLab.getState().dropShot();
  useBrew.setState({ step: 0, busy: false, values: {}, spices: [], value: 0, result: null, grade: 2 });
  perform('hand');
  setAuto(auto);
}

let espressoBean = useLab.getState().recipe.bean;
/** The brew bar is at the far end, so this is a cut rather than a walk. */
export function openBrewBar(): void {
  espressoBean = useLab.getState().recipe.bean;
  stage.corner = stage.from = CORNER.brew;
  useBrew.setState({ active: true, step: -1, busy: false, result: null });
  perform('hand');
}
export function closeBrewBar(): void {
  hold();
  useHost.setState({ chill: false });
  useLab.getState().setRecipe({ bean: espressoBean });
  stage.corner = stage.from = CORNER.main;
  useBrew.setState({ active: false, step: -1, busy: false, auto: false, result: null });
  perform('idle');
}
