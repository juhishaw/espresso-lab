/**
 * The frother. Steaming milk is two jobs done in order:
 *   1. Stretch: the tip sits at the surface and pulls in air. This makes foam.
 *   2. Swirl: the tip goes under and spins the milk. This breaks big bubbles into silk.
 * All the while, steam heats the milk towards the point where it scalds.
 */
import { b, type Bilingual } from '../i18n/bilingual';
import { clamp } from './extraction';

export type MilkId = 'whole' | 'skim' | 'oat' | 'almond';
export type Wand = 'stretch' | 'swirl';
export type FrothMode = 'steam' | 'cold';

export const MILKS: Record<MilkId, { name: Bilingual; why: Bilingual; foaming: number }> = {
  whole: {
    name: b('Whole', 'फ़ुल क्रीम'), foaming: 1,
    why: b('Fat gives body and protein holds the bubbles. The easiest milk to texture.', 'चिकनाई से गाढ़ापन आता है और प्रोटीन बुलबुले थामता है। झाग बनाना सबसे आसान।'),
  },
  skim: {
    name: b('Skimmed', 'स्किम्ड'), foaming: 1.25,
    why: b('Little fat, so it foams fast but the foam is stiff and dry.', 'चिकनाई कम, इसलिए झाग जल्दी बनती है, पर सूखी और सख़्त।'),
  },
  oat: {
    name: b('Oat', 'ओट'), foaming: 0.92,
    why: b('Naturally sweet and creamy. Barista versions add a little oil to hold foam.', 'क़ुदरती मीठा और मलाईदार। बरिस्ता वाले पैक में झाग टिकाने के लिए थोड़ा तेल होता है।'),
  },
  almond: {
    name: b('Almond', 'बादाम'), foaming: 0.68,
    why: b('Low protein, so foam is thin. It can curdle in very acidic coffee.', 'प्रोटीन कम, इसलिए झाग पतली। बहुत खट्टी कॉफ़ी में फट सकता है।'),
  },
};
export const MILK_IDS = Object.keys(MILKS) as MilkId[];

export interface MilkState {
  time: number;
  temperature: number;
  /** Foam as a percent of milk volume. */
  foam: number;
  /** 0 = coarse bubbles, 1 = silk. */
  silk: number;
}

export const FRIDGE = 4;
export const MILK_TEMPERATURE = { min: 55, max: 65, scald: 70, limit: 80 };
export const freshMilk = (): MilkState => ({ time: 0, temperature: FRIDGE, foam: 0, silk: 0.2 });

export function stepMilk(state: MilkState, milk: MilkId, wand: Wand, mode: FrothMode, dt: number): MilkState {
  const { foaming } = MILKS[milk];
  let { temperature, foam, silk } = state;
  if (mode === 'steam') temperature += (110 - temperature) * (1 - Math.exp(-0.042 * dt));
  else temperature += 0.12 * dt;

  if (wand === 'stretch') {
    // Past about 40°C the proteins have started to set, so late air makes coarse bubbles.
    const late = temperature > 40;
    foam += (late ? 1.8 : 3.5) * foaming * dt;
    silk -= (late ? 0.09 : 0.01) * dt;
  } else {
    foam -= 0.12 * dt;
    silk += (1 - silk) * 0.16 * dt;
  }
  return { time: state.time + dt, temperature, foam: clamp(foam, 0, 60), silk: clamp(silk, 0, 1) };
}

/** What a trained hand would do next: air first, then swirl, then stop. */
export function guideWand(state: MilkState, target: { min: number; max: number }, mode: FrothMode): Wand | 'stop' {
  const goal = (target.min + target.max) / 2 + 1;
  if (mode === 'cold') return state.foam < goal && state.silk < 0.5 ? 'stretch' : state.silk < 0.5 ? 'swirl' : 'stop';
  if (state.temperature >= 61) return 'stop';
  return state.foam < goal && state.temperature < 40 ? 'stretch' : 'swirl';
}

export type MilkTip = 'ideal' | 'cool' | 'scalded' | 'hot' | 'flat' | 'thick' | 'coarse';
export interface MilkResult extends MilkState {
  score: number;
  tip: MilkTip;
}

export function judgeMilk(state: MilkState, target: { min: number; max: number }, mode: FrothMode): MilkResult {
  const miss = (x: number, lo: number, hi: number, falloff: number) => clamp(1 - Math.max(lo - x, x - hi, 0) / falloff, 0, 1);
  const { temperature: t, foam, silk } = state;
  const heat = mode === 'cold' ? 1 : miss(t, MILK_TEMPERATURE.min, MILK_TEMPERATURE.max, 20);
  const air = miss(foam, target.min, target.max, 18);
  const texture = miss(silk, 0.45, 1, 0.45);
  const score = Math.round(40 * heat + 40 * air + 20 * texture);

  let tip: MilkTip = 'ideal';
  if (mode === 'steam' && t > MILK_TEMPERATURE.scald) tip = 'scalded';
  else if (mode === 'steam' && t < MILK_TEMPERATURE.min) tip = 'cool';
  else if (mode === 'steam' && t > MILK_TEMPERATURE.max) tip = 'hot';
  else if (foam < target.min) tip = 'flat';
  else if (foam > target.max) tip = 'thick';
  else if (silk < 0.45) tip = 'coarse';
  return { ...state, score, tip };
}
