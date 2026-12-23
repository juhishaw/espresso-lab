/**
 * Tasting notes. A balanced shot tastes of its bean. A bad one tastes of its mistake,
 * with the bean only faintly behind it. Notes are picked by hashing the recipe, so the
 * same recipe always tastes the same.
 */
import { b, type Bilingual } from '../i18n/bilingual';
import { BEANS } from './beans';
import type { Recipe } from './extraction';
import type { Verdict } from './scoring';

export interface TastingNotes {
  flavours: Bilingual[];
  comment: Bilingual;
}

const FAULTS = {
  under: [b('lemon pith', 'नींबू का सफ़ेद छिलका'), b('green apple', 'हरा सेब'), b('raw almond', 'कच्चा बादाम'), b('unripe plum', 'कच्चा आलूबुखारा'), b('sea salt', 'नमक')],
  over: [b('burnt toast', 'जला टोस्ट'), b('ash', 'राख'), b('over-steeped tea', 'ज़्यादा उबली चाय'), b('charred oak', 'जली लकड़ी'), b('grapefruit rind', 'चकोतरे का छिलका')],
};

const COMMENTS: Record<Verdict, Bilingual> = {
  under: b(
    'Acids dissolve first and sugars later. This shot stopped at the acids, so it tastes sharp and thin.',
    'खटास पहले घुलती है, मिठास बाद में। यह शॉट खटास पर ही रुक गया, इसलिए तीखा और पतला है।',
  ),
  balanced: b(
    'Acids, sugars and a little bitterness are all present, so the character of the bean comes through.',
    'खटास, मिठास और हल्की कड़वाहट, तीनों मौजूद हैं, इसलिए दाने का असली स्वाद आता है।',
  ),
  over: b(
    'After the sugars, water pulls out bitter, drying compounds. This shot went on long enough to reach them.',
    'मिठास के बाद पानी कड़वे, मुँह सुखाने वाले तत्व निकालता है। यह शॉट वहाँ तक पहुँच गया।',
  ),
};

/** Small deterministic string hash (FNV-1a). */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function pickTastingNotes(verdict: Verdict, recipe: Recipe): TastingNotes {
  const bean = BEANS[recipe.bean].flavours;
  const seed = hash(JSON.stringify([recipe.grind, recipe.dose, recipe.temperature, recipe.pressure, recipe.preInfusion]));
  const neighbours = (list: Bilingual[], count: number) =>
    Array.from({ length: count }, (_, i) => list[((seed % list.length) + i) % list.length]!);
  return {
    flavours: verdict === 'balanced' ? neighbours(bean, 3) : [...neighbours(FAULTS[verdict], 2), bean[seed % bean.length]!],
    comment: COMMENTS[verdict],
  };
}
