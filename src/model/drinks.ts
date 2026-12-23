/**
 * The menu: six hot and six cold drinks, each a recipe on top of the same espresso.
 * `build` is the real order of assembly. It matters: what goes in first decides whether a
 * drink blends or layers.
 */
import { b, type Bilingual } from '../i18n/bilingual';
import type { Rgb } from './coffeeColour';
import { FLAVOUR_IDS, FLAVOURS, PUMP_ML, totalPumps, type FlavourId, type Pumps } from './flavours';

export type DrinkId =
  | 'espresso' | 'americano' | 'cappuccino' | 'flatWhite' | 'latte' | 'mocha'
  | 'icedAmericano' | 'icedLatte' | 'icedMacchiato' | 'icedMocha' | 'espressoTonic' | 'shakerato';

export type BuildStep = 'ice' | 'water' | 'tonic' | 'milk' | 'espresso' | 'foam' | 'art' | 'shake';
export type VesselId = 'demitasse' | 'cup' | 'tall' | 'highball' | 'coupe';

export interface Drink {
  name: Bilingual;
  temperature: 'hot' | 'cold';
  vessel: VesselId;
  /** Millilitres. Milk is liquid milk before frothing. */
  water: number;
  milk: number;
  /** Foam as a share of the milk, in percent. Null when the drink has no foam. */
  foam: { min: number; max: number } | null;
  build: BuildStep[];
  /** House recipe for syrups. The barista can change it. */
  pumps?: Partial<Record<FlavourId, number>>;
  what: Bilingual;
  why: Bilingual;
}

export const DRINKS: Record<DrinkId, Drink> = {
  espresso: {
    name: b('Espresso', 'एस्प्रेसो'), temperature: 'hot', vessel: 'demitasse', water: 0, milk: 0, foam: null,
    build: ['espresso'],
    what: b('The shot on its own.', 'सिर्फ़ शॉट, और कुछ नहीं।'),
    why: b('Nothing hides here. Every change in grind or temperature shows.', 'यहाँ कुछ छिपता नहीं। पिसाई या तापमान का हर बदलाव स्वाद में दिखता है।'),
  },
  americano: {
    name: b('Americano', 'अमेरिकानो'), temperature: 'hot', vessel: 'cup', water: 120, milk: 0, foam: null,
    build: ['water', 'espresso'],
    what: b('Espresso over hot water.', 'गर्म पानी पर एस्प्रेसो।'),
    why: b('Water goes in first so the crema stays on top instead of breaking up.', 'पानी पहले डालते हैं ताकि क्रेमा टूटे नहीं, ऊपर बना रहे।'),
  },
  cappuccino: {
    name: b('Cappuccino', 'कैपुचीनो'), temperature: 'hot', vessel: 'cup', water: 0, milk: 110, foam: { min: 28, max: 40 },
    build: ['espresso', 'milk', 'art'],
    what: b('Equal parts espresso, milk and thick foam.', 'एस्प्रेसो, दूध और गाढ़ी झाग, लगभग बराबर।'),
    why: b('Less milk than a latte, so the coffee stays in front. The foam keeps it hot.', 'लाटे से कम दूध, इसलिए कॉफ़ी आगे रहती है। झाग इसे गर्म रखती है।'),
  },
  flatWhite: {
    name: b('Flat white', 'फ़्लैट व्हाइट'), temperature: 'hot', vessel: 'cup', water: 0, milk: 130, foam: { min: 6, max: 14 },
    build: ['espresso', 'milk', 'art'],
    what: b('Espresso with silky milk and almost no foam.', 'एस्प्रेसो और रेशमी दूध, झाग नाममात्र।'),
    why: b('Very fine bubbles make the milk feel like wet paint, so it blends with the crema.', 'बहुत महीन बुलबुलों से दूध चिकना बनता है और क्रेमा में घुल जाता है।'),
  },
  latte: {
    name: b('Latte', 'लाटे'), temperature: 'hot', vessel: 'tall', water: 0, milk: 200, foam: { min: 12, max: 22 },
    build: ['espresso', 'milk', 'art'],
    what: b('One part espresso, five parts milk, a finger of foam.', 'एक हिस्सा एस्प्रेसो, पाँच हिस्सा दूध, ऊपर थोड़ी झाग।'),
    why: b('The milk softens the coffee, so beans with body work best.', 'दूध कॉफ़ी को नरम कर देता है, इसलिए भारी स्वाद वाले दाने बेहतर रहते हैं।'),
  },
  mocha: {
    name: b('Mocha', 'मोका'), temperature: 'hot', vessel: 'tall', water: 0, milk: 180, foam: { min: 12, max: 22 },
    build: ['espresso', 'milk', 'art'], pumps: { chocolate: 2 },
    what: b('A latte built on dark chocolate.', 'डार्क चॉकलेट पर बनी लाटे।'),
    why: b('Hot espresso melts the chocolate before the milk goes in.', 'दूध से पहले गर्म एस्प्रेसो चॉकलेट को पिघला देता है।'),
  },
  icedAmericano: {
    name: b('Iced Americano', 'आइस्ड अमेरिकानो'), temperature: 'cold', vessel: 'highball', water: 130, milk: 0, foam: null,
    build: ['ice', 'water', 'espresso'],
    what: b('Espresso over cold water and ice.', 'ठंडे पानी और बर्फ़ पर एस्प्रेसो।'),
    why: b('Cold dulls sweetness, so a bright, light roast tastes clearer.', 'ठंड में मिठास दब जाती है, इसलिए हल्का रोस्ट ज़्यादा साफ़ लगता है।'),
  },
  icedLatte: {
    name: b('Iced latte', 'आइस्ड लाटे'), temperature: 'cold', vessel: 'highball', water: 0, milk: 160, foam: { min: 20, max: 40 },
    build: ['ice', 'milk', 'espresso', 'foam'],
    what: b('Cold milk and ice with espresso on top.', 'ठंडा दूध, बर्फ़ और ऊपर एस्प्रेसो।'),
    why: b('Milk goes in before the hot shot, so the ice melts less.', 'गर्म शॉट से पहले दूध डालते हैं ताकि बर्फ़ कम पिघले।'),
  },
  icedMacchiato: {
    name: b('Iced caramel macchiato', 'आइस्ड कैरेमल मैकियाटो'), temperature: 'cold', vessel: 'highball', water: 0, milk: 160, foam: { min: 20, max: 40 },
    build: ['ice', 'milk', 'espresso', 'foam'], pumps: { vanilla: 1, caramel: 2 },
    what: b('Syrup, milk, then espresso, in layers.', 'सिरप, दूध, फिर एस्प्रेसो, परतों में।'),
    why: b('Sugar makes the bottom heavy and the shot floats, so the layers hold.', 'चीनी से नीचे की परत भारी होती है और शॉट तैरता है, इसलिए परतें टिकती हैं।'),
  },
  icedMocha: {
    name: b('Iced mocha', 'आइस्ड मोका'), temperature: 'cold', vessel: 'highball', water: 0, milk: 150, foam: { min: 20, max: 40 },
    build: ['ice', 'milk', 'espresso', 'foam'], pumps: { chocolate: 2 },
    what: b('Dark chocolate, cold milk and espresso.', 'डार्क चॉकलेट, ठंडा दूध और एस्प्रेसो।'),
    why: b('Chocolate thickens when cold, so it sits at the bottom until you stir.', 'ठंड में चॉकलेट गाढ़ी होकर नीचे बैठती है, इसलिए चलाकर पिएँ।'),
  },
  espressoTonic: {
    name: b('Espresso tonic', 'एस्प्रेसो टॉनिक'), temperature: 'cold', vessel: 'highball', water: 140, milk: 0, foam: null,
    build: ['ice', 'tonic', 'espresso'],
    what: b('Espresso floated on tonic water.', 'टॉनिक वॉटर पर तैरता एस्प्रेसो।'),
    why: b('Pour slowly. Crema meeting bubbles foams up fast. Fruity light roasts suit it best.', 'धीरे डालें। क्रेमा और बुलबुले मिलते ही झाग उठती है। फलों वाला हल्का रोस्ट सबसे अच्छा।'),
  },
  shakerato: {
    name: b('Shakerato', 'शेकेराटो'), temperature: 'cold', vessel: 'coupe', water: 0, milk: 0, foam: null,
    build: ['ice', 'espresso', 'shake'], pumps: { vanilla: 1 },
    what: b('Espresso shaken hard with ice.', 'बर्फ़ के साथ ज़ोर से हिलाया एस्प्रेसो।'),
    why: b('Shaking chills it in seconds and traps air, which makes foam without milk.', 'हिलाने से सेकंडों में ठंडा होता है और हवा भरती है, यानी बिना दूध की झाग।'),
  },
};

/** Capacity in millilitres. Ice takes up room, so cold glasses are larger. */
export const VESSELS: Record<VesselId, { capacity: number }> = {
  demitasse: { capacity: 95 }, cup: { capacity: 235 }, tall: { capacity: 320 }, highball: { capacity: 400 }, coupe: { capacity: 130 },
};

/** Each layer's bottom and height as a share of the vessel, so 2D and 3D always agree. */
export function stack(layers: Layer[], vessel: VesselId, iced: boolean): { layer: Layer; from: number; height: number }[] {
  const total = layers.reduce((sum, l) => sum + l.ml, 0);
  if (total === 0) return [];
  // Ice pushes the liquid up.
  const lift = iced ? 1 + Math.min(100, total * 0.6) / total : 1;
  const scale = Math.min(lift / VESSELS[vessel].capacity, 0.94 / total);
  let from = 0;
  return layers.map((layer) => {
    const height = layer.ml * scale;
    from += height;
    return { layer, from: from - height, height };
  });
}

export const DRINK_IDS = Object.keys(DRINKS) as DrinkId[];
export const HOT = DRINK_IDS.filter((id) => DRINKS[id].temperature === 'hot');
export const COLD = DRINK_IDS.filter((id) => DRINKS[id].temperature === 'cold');

export type LayerKind = 'syrup' | 'water' | 'tonic' | 'milk' | 'coffee' | 'blend' | 'crema' | 'foam';
export interface Layer {
  kind: LayerKind;
  ml: number;
  colour: Rgb;
}

const MILK: Rgb = [240, 228, 208];
const FOAM: Rgb = [250, 242, 228];
const COFFEE: Rgb = [58, 26, 12];
const WATER: Rgb = [196, 205, 206];

const mix = (a: Rgb, c: Rgb, t: number): Rgb => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t];
const hex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as unknown as Rgb;

/**
 * What is in the glass, bottom to top, after the first `done` build steps.
 * Hot milk drinks blend into one colour. Cold drinks stay layered.
 */
export function layersOf(drink: Drink, done: number, shot: { grams: number; crema: Rgb }, foamPercent: number, pumps: Pumps): Layer[] {
  const steps = new Set(drink.build.slice(0, done));
  const layers: Layer[] = [];
  const pumped = totalPumps(pumps);
  if (pumped > 0) {
    const colour = FLAVOUR_IDS.reduce<Rgb>((sum, id) => mix(sum, hex(FLAVOURS[id].colour), pumps[id] / pumped), hex(FLAVOURS[FLAVOUR_IDS.find((id) => pumps[id] > 0)!].colour));
    layers.push({ kind: 'syrup', ml: pumped * PUMP_ML, colour });
  }
  const foamMl = (drink.milk * foamPercent) / 100;

  if (steps.has('shake')) {
    return [{ kind: 'blend', ml: shot.grams + pumped * PUMP_ML + 18, colour: [112, 66, 36] }, { kind: 'foam', ml: 26, colour: [205, 164, 118] }];
  }
  if (steps.has('water') && !steps.has('espresso')) layers.push({ kind: 'water', ml: drink.water, colour: WATER });
  if (steps.has('tonic')) layers.push({ kind: 'tonic', ml: drink.water, colour: WATER });

  if (drink.temperature === 'hot' && steps.has('espresso')) {
    if (steps.has('milk')) {
      const total = shot.grams + drink.milk;
      layers.push({ kind: 'blend', ml: total, colour: mix(COFFEE, MILK, 0.42 + 0.3 * (drink.milk / total)) });
    } else {
      layers.push({ kind: 'coffee', ml: shot.grams + drink.water, colour: COFFEE });
      layers.push({ kind: 'crema', ml: 6, colour: shot.crema });
    }
  } else {
    if (steps.has('milk')) layers.push({ kind: 'milk', ml: drink.milk, colour: MILK });
    if (steps.has('espresso')) {
      const diluted = steps.has('water') ? drink.water : 0;
      layers.push({ kind: 'coffee', ml: shot.grams + diluted, colour: COFFEE });
      layers.push({ kind: 'crema', ml: 5, colour: shot.crema });
    }
  }
  if ((steps.has('foam') || steps.has('art')) && foamMl > 1) layers.push({ kind: 'foam', ml: foamMl, colour: FOAM });
  return layers;
}
