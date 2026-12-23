/**
 * Turns a finished shot into something a person can taste: a verdict, a score out
 * of 100, and one concrete suggestion for the next shot.
 */
import { channelling, clamp, TARGET_RATIO, type Recipe, type ShotState } from './extraction';
import { pickTastingNotes, type TastingNotes } from './tastingNotes';

export type Verdict = 'under' | 'balanced' | 'over';

/** Keys into the i18n dictionary, so the model stays language-free. */
export type CoachTip =
  | 'perfect'
  | 'finer'
  | 'coarser'
  | 'hotter'
  | 'cooler'
  | 'channelling'
  | 'stopEarlier'
  | 'stopLater';

export interface ShotResult {
  id: string;
  recipe: Recipe;
  time: number;
  yield: number;
  ratio: number;
  /** Extraction yield in percent. */
  extraction: number;
  /** Strength: total dissolved solids in percent. */
  tds: number;
  verdict: Verdict;
  score: number;
  godShot: boolean;
  tip: CoachTip;
  notes: TastingNotes;
}

export const TARGET = {
  time: { min: 25, max: 30 },
  extraction: { min: 18, max: 22 },
  ratioTolerance: 0.1,
} as const;

const round = (x: number, digits: number) => Number(x.toFixed(digits));

/** 1 inside [min, max], falling linearly to 0 at `falloff` outside it. */
function closeness(x: number, min: number, max: number, falloff: number): number {
  const miss = Math.max(min - x, x - max, 0);
  return clamp(1 - miss / falloff, 0, 1);
}

export function verdictFor(extraction: number): Verdict {
  if (extraction < TARGET.extraction.min) return 'under';
  if (extraction > TARGET.extraction.max) return 'over';
  return 'balanced';
}

/** The single most useful change to make next, most important problem first. */
function coach(r: Omit<ShotResult, 'tip' | 'notes' | 'id' | 'score'>): CoachTip {
  if (r.godShot) return 'perfect';
  if (r.ratio < TARGET_RATIO - TARGET.ratioTolerance) return 'stopLater';
  if (r.ratio > TARGET_RATIO + TARGET.ratioTolerance) return 'stopEarlier';
  if (channelling(r.recipe) > 0.3) return 'channelling';
  if (r.time < TARGET.time.min) return 'finer';
  if (r.time > TARGET.time.max) return 'coarser';
  return r.verdict === 'under' ? 'hotter' : 'cooler';
}

export function judgeShot(shot: ShotState, recipe: Recipe, id: string): ShotResult {
  // Judge the same rounded numbers the player sees, so "30.0 s" can never lose to 30.04.
  const time = round(shot.time, 1);
  const grams = round(shot.yield, 1);
  const ratio = round(shot.yield / recipe.dose, 2);
  const extraction = round(shot.extraction * 100, 1);
  const tds = grams > 0 ? round((shot.extraction * recipe.dose * 100) / shot.yield, 1) : 0;
  const verdict = verdictFor(extraction);

  const ratioMiss = Math.abs(ratio - TARGET_RATIO);
  const timeOk = time >= TARGET.time.min && time <= TARGET.time.max;
  const godShot = round(ratioMiss, 2) <= TARGET.ratioTolerance && timeOk && verdict === 'balanced';

  const score = Math.round(
    35 * closeness(ratio, TARGET_RATIO - 0.03, TARGET_RATIO + 0.03, 1) +
      35 * closeness(time, TARGET.time.min, TARGET.time.max, 14) +
      30 * closeness(extraction, 19, 21, 6),
  );

  const partial = { recipe: { ...recipe }, time, yield: grams, ratio, extraction, tds, verdict, godShot };
  return {
    ...partial,
    id,
    score,
    tip: coach(partial),
    notes: pickTastingNotes(verdict, recipe),
  };
}

/** The whole drink: mostly the shot, because milk cannot rescue a bad one. */
export const scoreDrink = (shot: number, milk: number | null): number => (milk === null ? shot : Math.round(shot * 0.65 + milk * 0.35));
