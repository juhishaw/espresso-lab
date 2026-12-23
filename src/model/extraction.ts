/**
 * The extraction model.
 *
 * Pure functions only: no React, no Three.js, no clock. The caller owns time and
 * asks for one small step at a time, which makes the model trivial to unit-test
 * and lets the UI, the 3D scene and the tests share exactly the same physics.
 *
 * It is "physics-ish": the shapes of the relationships are real (Darcy flow, water
 * viscosity, first-order dissolution), while the constants are tuned so that a
 * textbook recipe gives a textbook shot. See the README for the full walkthrough.
 */

import { BEANS, type BeanId } from './beans';

/** Everything the barista can change. */
export interface Recipe {
  bean: BeanId;
  /** Mean particle size in microns. Smaller = finer. */
  grind: number;
  /** Dry coffee in grams. */
  dose: number;
  /** Brew water temperature in °C. */
  temperature: number;
  /** Pump pressure in bar. */
  pressure: number;
  /** Soak the puck at low pressure before ramping up. */
  preInfusion: boolean;
}

export type ShotPhase = 'wetting' | 'flowing' | 'draining' | 'finished';

/** A snapshot of a shot in progress. */
export interface ShotState {
  phase: ShotPhase;
  /** Seconds since the pump started. Freezes when the pump stops. */
  time: number;
  /** Seconds since the pump stopped. */
  drainTime: number;
  /** Water soaked into the puck, in grams. */
  absorbed: number;
  /** Liquid in the cup, in grams. */
  yield: number;
  /** Fraction of the dry dose dissolved, 0..1 (0.20 = 20% extraction). */
  extraction: number;
  /** Flow into the cup right now, g/s. */
  flow: number;
  /** Pressure at the puck right now, bar. */
  pressure: number;
  /** When the first drop fell, or null if it has not yet. */
  firstDrip: number | null;
}

/** Slider bounds, shared by the UI and the tests. */
export const RECIPE_LIMITS = {
  grind: { min: 200, max: 480, step: 5 },
  dose: { min: 14, max: 22, step: 0.5 },
  temperature: { min: 88, max: 96, step: 0.5 },
  pressure: { min: 6, max: 12, step: 0.5 },
} as const;

/** Deliberately a near miss: slightly too coarse, so the first lesson is "grind finer". */
export const DEFAULT_RECIPE: Recipe = {
  bean: 'colombia',
  grind: 350,
  dose: 18,
  temperature: 93,
  pressure: 9,
  preInfusion: false,
};

/** The recipe at which every relative factor below equals 1. */
const REFERENCE = { grind: 300, dose: 18, temperature: 93, pressure: 9 };

const MODEL = {
  /** Flow through a fresh, saturated reference puck (g/s). */
  baseFlow: 1.42,
  /** Pressure at which puck compression cancels out extra push (bar). */
  compressionPressure: 14,
  /** How much the puck opens up as coffee dissolves out of it. */
  washout: 0.45,
  /** Grams of water each gram of dry coffee holds. */
  absorption: 1.15,
  /** A dry puck wicks water faster than a full one passes it. */
  wettingBoost: 2.8,
  /** Fraction of the coffee that can dissolve at all. */
  maxExtraction: 0.28,
  /** First-order dissolution rate for the reference recipe (1/s). */
  dissolutionRate: 0.057,
  /** Fractional rate change per °C. */
  temperatureSensitivity: 0.055,
  /** Seconds for pressure to build, and for flow to die away. */
  pressureRamp: 0.8,
  drainTau: 0.4,
  preInfusionPressure: 3,
  preInfusionSeconds: 6,
} as const;

/** The ratio everyone is chasing: 1 g coffee to 2 g espresso. */
export const TARGET_RATIO = 2;
/** Safety cut-offs: a real barista would have given up, and the cup is only so big. */
export const MAX_SHOT_SECONDS = 60;
export const MAX_RATIO = 3.2;

export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** Dynamic viscosity of water (Vogel equation), Pa·s. Hotter water is thinner. */
export function waterViscosity(celsius: number): number {
  return 2.414e-5 * 10 ** (247.8 / (celsius + 273.15 - 140));
}

/**
 * Effective driving pressure. More pressure pushes harder but also squeezes the puck
 * tighter, so flow levels off instead of rising linearly.
 */
function pressureDrive(bar: number): number {
  return bar * Math.exp(-bar / MODEL.compressionPressure);
}

/**
 * Channelling: water punching holes through the puck instead of soaking it evenly.
 * Fine grinds and high pressure cause it, and pre-infusion mostly prevents it.
 * Returns 0 (even) to 1 (badly channelled).
 */
export function channelling(recipe: Recipe): number {
  const fineness = clamp((290 - recipe.grind) / 90, 0, 1);
  const overPressure = clamp((recipe.pressure - 9) / 3, 0, 1);
  const risk = 0.35 * fineness + 0.35 * overPressure + 0.5 * fineness * overPressure;
  return clamp(risk * (recipe.preInfusion ? 0.25 : 1), 0, 1);
}

/** Darcy's law: flow = permeability × pressure ÷ (viscosity × puck depth). */
function darcyFlow(recipe: Recipe, bar: number): number {
  // Kozeny–Carman: permeability grows with the square of particle size.
  const permeability = BEANS[recipe.bean].permeability * (recipe.grind / REFERENCE.grind) ** 2;
  const depth = recipe.dose / REFERENCE.dose;
  const viscosity = waterViscosity(recipe.temperature) / waterViscosity(REFERENCE.temperature);
  const push = pressureDrive(bar) / pressureDrive(REFERENCE.pressure);
  return (MODEL.baseFlow * permeability * push) / (viscosity * depth);
}

export function createShot(): ShotState {
  return {
    phase: 'wetting',
    time: 0,
    drainTime: 0,
    absorbed: 0,
    yield: 0,
    extraction: 0,
    flow: 0,
    pressure: 0,
    firstDrip: null,
  };
}

/** Pump off. Residual pressure still pushes a few drops through. */
export function stopShot(state: ShotState): ShotState {
  if (state.phase === 'draining' || state.phase === 'finished') return state;
  return { ...state, phase: 'draining' };
}

/** Yield once the after-drip has landed. Used by auto-stop to cut the pump early. */
export function projectedYield(state: ShotState): number {
  return state.yield + state.flow * MODEL.drainTau;
}

/** Advance the shot by `dt` seconds. Keep dt small (the runner uses 1/60 s). */
export function stepShot(state: ShotState, recipe: Recipe, dt: number): ShotState {
  if (state.phase === 'finished') return state;

  if (state.phase === 'draining') {
    const decay = Math.exp(-dt / MODEL.drainTau);
    const drainTime = state.drainTime + dt;
    return {
      ...state,
      drainTime,
      pressure: state.pressure * decay,
      // Exact integral of the exponential, so the total does not depend on dt.
      yield: state.yield + state.flow * MODEL.drainTau * (1 - decay),
      flow: state.flow * decay,
      phase: drainTime > MODEL.drainTau * 6 ? 'finished' : 'draining',
    };
  }

  const time = state.time + dt;
  const soaking = recipe.preInfusion && time < MODEL.preInfusionSeconds;
  const targetPressure = soaking ? MODEL.preInfusionPressure : recipe.pressure;
  const pressure =
    state.pressure + (targetPressure - state.pressure) * (1 - Math.exp(-dt / MODEL.pressureRamp));

  const potentialFlow = darcyFlow(recipe, pressure);
  const channels = channelling(recipe);
  // Channelled water skips part of the bed, which caps how much can dissolve.
  const ceiling = MODEL.maxExtraction * (1 - 0.22 * channels);

  // 1. Wetting: water fills the dry puck and nothing reaches the cup.
  const capacity = recipe.dose * MODEL.absorption;
  const absorbed = Math.min(capacity, state.absorbed + potentialFlow * MODEL.wettingBoost * dt);
  const saturation = absorbed / capacity;
  const wet = saturation >= 1;

  // 2. Flow: the puck becomes more permeable as solubles wash out of it.
  const washout = 1 + MODEL.washout * (state.extraction / MODEL.maxExtraction);
  const targetFlow = wet ? potentialFlow * washout * (1 + 0.45 * channels) : 0;
  const flow = state.flow + (targetFlow - state.flow) * (1 - Math.exp(-dt / 0.9));

  // 3. Dissolution: first-order approach to the ceiling. Finer particles expose more
  //    surface, hotter water dissolves faster, and moving water keeps the gradient steep.
  const surface = (REFERENCE.grind / recipe.grind) ** 0.8;
  const heat = Math.exp(
    MODEL.temperatureSensitivity * (recipe.temperature - REFERENCE.temperature),
  );
  const agitation = wet ? (Math.max(flow, 0.15) / MODEL.baseFlow) ** 0.4 : 0.3 * saturation;
  const rate = MODEL.dissolutionRate * BEANS[recipe.bean].solubility * surface * heat * agitation;
  const extraction =
    state.extraction + Math.max(0, ceiling - state.extraction) * (1 - Math.exp(-rate * dt));

  return {
    ...state,
    phase: wet ? 'flowing' : 'wetting',
    time,
    absorbed,
    pressure,
    flow,
    yield: state.yield + flow * dt,
    extraction,
    firstDrip: state.firstDrip ?? (wet ? time : null),
  };
}

/** Should the machine cut the pump by itself? */
export function shouldStop(state: ShotState, recipe: Recipe, stopAtTarget: boolean): boolean {
  if (state.time >= MAX_SHOT_SECONDS) return true;
  return projectedYield(state) >= recipe.dose * (stopAtTarget ? TARGET_RATIO : MAX_RATIO);
}

/** Run a whole shot instantly. Used by the tests and handy in the console. */
export function simulateShot(recipe: Recipe, stopAtTarget = true, dt = 1 / 60): ShotState {
  let state = createShot();
  while (state.phase !== 'finished') {
    state = stepShot(state, recipe, dt);
    if (shouldStop(state, recipe, stopAtTarget)) state = stopShot(state);
  }
  return state;
}
