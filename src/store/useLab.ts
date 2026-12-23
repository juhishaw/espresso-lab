/**
 * App state (Zustand). Two speeds of data live in this app:
 *
 *  - Here: things React renders. Settings, results, and a telemetry snapshot that
 *    the shot runner publishes ten times a second.
 *  - `live` in shotRunner.ts: the raw simulation state, mutated every frame and read
 *    directly by the 3D scene, so animation never causes a React render.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { BRAND } from '../brand';
import { createShot, DEFAULT_RECIPE, RECIPE_LIMITS, clamp, type Recipe, type ShotState } from '../model/extraction';
import type { ShotResult } from '../model/scoring';
import { BEANS, type BeanId } from '../model/beans';
import type { Lang } from '../i18n/bilingual';

export type Theme = 'dark' | 'light';
export type LabPhase = 'idle' | 'brewing' | 'draining' | 'done';
export interface FlowPoint {
  time: number;
  flow: number;
}

const LEADERBOARD_SIZE = 8;

interface LabState {
  recipe: Recipe;
  autoStop: boolean;
  phase: LabPhase;
  telemetry: ShotState;
  /** Flow samples for the graph, plus the previous shot for comparison. */
  history: FlowPoint[];
  previousHistory: FlowPoint[];
  result: ShotResult | null;
  leaderboard: ShotResult[];
  theme: Theme;
  lang: Lang;
  sound: boolean;
  latteOpen: boolean;

  setRecipe: (patch: Partial<Recipe>) => void;
  setAutoStop: (on: boolean) => void;
  beginShot: () => void;
  publish: (telemetry: ShotState) => void;
  finishShot: (telemetry: ShotState, result: ShotResult) => void;
  /** Empties the cup, ready for another order. */
  dropShot: () => void;
  clearLeaderboard: () => void;
  setTheme: (theme: Theme) => void;
  setLang: (lang: Lang) => void;
  setSound: (on: boolean) => void;
  setLatteOpen: (open: boolean) => void;
}

function rank(board: ShotResult[], shot: ShotResult): ShotResult[] {
  // Ignore accidental taps: a shot has to put something in the cup to be ranked.
  if (shot.yield < 5) return board;
  // The model is deterministic, so repeating a recipe gives the same shot. List it once.
  const signature = (r: ShotResult) => JSON.stringify([r.recipe, r.time, r.yield]);
  return [...board.filter((r) => signature(r) !== signature(shot)), shot]
    .sort((a, b) => b.score - a.score)
    .slice(0, LEADERBOARD_SIZE);
}

/** Saved data can be stale or hand-edited, so never trust a number out of range. */
function sanitiseRecipe(raw: Partial<Recipe> | undefined): Recipe {
  const pick = (key: keyof typeof RECIPE_LIMITS) => {
    const value = raw?.[key];
    const { min, max } = RECIPE_LIMITS[key];
    return typeof value === 'number' && Number.isFinite(value) ? clamp(value, min, max) : DEFAULT_RECIPE[key];
  };
  const bean = raw?.bean as BeanId | undefined;
  return {
    bean: bean && Object.hasOwn(BEANS, bean) ? bean : DEFAULT_RECIPE.bean,
    grind: pick('grind'),
    dose: pick('dose'),
    temperature: pick('temperature'),
    pressure: pick('pressure'),
    preInfusion: raw?.preInfusion === true,
  };
}

export const useLab = create<LabState>()(
  persist(
    (set) => ({
      recipe: DEFAULT_RECIPE,
      autoStop: true,
      phase: 'idle',
      telemetry: createShot(),
      history: [],
      previousHistory: [],
      result: null,
      leaderboard: [],
      theme: 'light',
      lang: 'en',
      sound: false,
      latteOpen: false,

      setRecipe: (patch) => set((s) => ({ recipe: { ...s.recipe, ...patch } })),
      setAutoStop: (autoStop) => set({ autoStop }),
      beginShot: () =>
        set((s) => ({
          phase: 'brewing',
          telemetry: createShot(),
          previousHistory: s.history,
          history: [],
          result: null,
        })),
      publish: (telemetry) =>
        set((s) => ({
          telemetry,
          phase: telemetry.phase === 'draining' ? 'draining' : 'brewing',
          history: [...s.history, { time: telemetry.time + telemetry.drainTime, flow: telemetry.flow }],
        })),
      finishShot: (telemetry, result) =>
        set((s) => ({
          telemetry,
          result,
          phase: 'done',
          leaderboard: rank(s.leaderboard, result),
        })),
      dropShot: () => set({ result: null, phase: 'idle', telemetry: createShot() }),
      clearLeaderboard: () => set({ leaderboard: [] }),
      setTheme: (theme) => set({ theme }),
      setLang: (lang) => set({ lang }),
      setSound: (sound) => set({ sound }),
      setLatteOpen: (latteOpen) => set({ latteOpen }),
    }),
    {
      name: BRAND.storageKey,
      version: 1,
      // Sound is left out on purpose: every visit starts muted.
      partialize: ({ recipe, autoStop, leaderboard, theme, lang }) => ({ recipe, autoStop, leaderboard, theme, lang }),
      merge: (saved, current) => {
        const s = (saved ?? {}) as Partial<LabState>;
        return {
          ...current,
          recipe: sanitiseRecipe(s.recipe),
          autoStop: s.autoStop !== false,
          leaderboard: Array.isArray(s.leaderboard)
            ? s.leaderboard.slice(0, LEADERBOARD_SIZE).map((shot) => ({ ...shot, recipe: sanitiseRecipe(shot.recipe) }))
            : [],
          theme: s.theme === 'dark' ? 'dark' : 'light',
          lang: s.lang === 'hi' ? 'hi' : 'en',
        };
      },
    },
  ),
);
