/**
 * The people at the counter. Each order is a drink plus one or two wishes, and the reaction
 * depends on what was actually served: the right drink, the wishes, and how well it was made.
 */
import { b, type Bilingual } from '../i18n/bilingual';
import type { ShapeName } from '../latte/guides';
import { BEANS, type BeanId } from './beans';
import { DRINK_IDS, DRINKS, type DrinkId } from './drinks';
import { FLAVOUR_IDS, FLAVOURS, totalPumps, type FlavourId, type Pumps } from './flavours';
import { MILK_IDS, MILKS, type MilkId } from './milk';
import type { Verdict } from './scoring';

export interface Person {
  name: Bilingual;
  skin: string;
  hair: string;
  style: 'short' | 'long' | 'wavy' | 'bun' | 'curls';
  shirt: string;
  trousers: string;
  /** A long tunic. */
  kurta?: boolean;
  moustache?: boolean;
  size: number;
  hello: Bilingual;
}
export const PEOPLE: readonly Person[] = [
  { name: b('Meera', 'मीरा'), skin: '#b57a54', hair: '#17100d', style: 'long', kurta: true, trousers: '#e9dcc4', shirt: '#a8453a', size: 0.97, hello: b('Namaste! It smells lovely in here.', 'नमस्ते! कितनी अच्छी ख़ुशबू है।') },
  { name: b('Kabir', 'कबीर'), skin: '#9a6241', hair: '#120d0b', style: 'short', trousers: '#6b5a45', shirt: '#35566d', size: 1.05, hello: b('Hey! Long morning already.', 'और भई! सुबह से भागदौड़ है।') },
  { name: b('Tenzin', 'तेनज़िन'), skin: '#c8926a', hair: '#15100e', style: 'short', trousers: '#3f3a34', shirt: '#7d7740', size: 1, hello: b('Hello, hello! Good to see you.', 'हेलो, हेलो! मिलकर अच्छा लगा।') },
  { name: b('Zoya', 'ज़ोया'), skin: '#c99872', hair: '#3a2015', style: 'curls', trousers: '#40597a', shirt: '#47705f', size: 0.95, hello: b('Hi! I have been looking forward to this.', 'हाय! इसी का इंतज़ार था।') },
  { name: b('Arun', 'अरुण'), skin: '#7c4b31', hair: '#6d6661', style: 'short', moustache: true, kurta: true, trousers: '#efe6d6', shirt: '#a39a88', size: 1.02, hello: b('Good day to you!', 'आपका दिन शुभ हो!') },
  { name: b('Lena', 'लेना'), skin: '#dcae8c', hair: '#8a5a30', style: 'wavy', trousers: '#4a4038', shirt: '#6d5a88', size: 1, hello: b('Hi there! This is my first visit.', 'हाय! मैं पहली बार आई हूँ।') },
];

export type Wish =
  | { kind: 'lessSweet' }
  | { kind: 'flavour'; flavour: FlavourId }
  | { kind: 'milk'; milk: MilkId }
  | { kind: 'roast'; roast: 'light' | 'dark' }
  | { kind: 'art'; art: ShapeName };
export interface Order {
  drink: DrinkId;
  wishes: Wish[];
}

const housePumps = (drink: DrinkId) => Object.values(DRINKS[drink].pumps ?? {}).reduce((a, n) => a + n, 0);

/** Every wish that makes sense for a drink. Nobody asks for oat milk in an Americano. */
export function possibleWishes(drink: DrinkId): Wish[] {
  const { milk, build } = DRINKS[drink];
  const syrups = housePumps(drink);
  return [
    ...(syrups >= 2 ? [{ kind: 'lessSweet' } as const] : []),
    ...(syrups === 0 && milk > 0 ? FLAVOUR_IDS.map((flavour) => ({ kind: 'flavour', flavour }) as const) : []),
    ...(milk > 0 ? MILK_IDS.filter((m) => m !== 'whole').map((m) => ({ kind: 'milk', milk: m }) as const) : []),
    ...(['light', 'dark'] as const).map((roast) => ({ kind: 'roast', roast }) as const),
    ...(build.includes('art') ? (['heart', 'tulip', 'rosetta'] as const).map((art) => ({ kind: 'art', art }) as const) : []),
  ];
}

/** `random` returns 0 to 1, like Math.random. */
export function makeOrder(random: () => number, not?: DrinkId): Order {
  const pick = <T>(list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(random() * list.length))]!;
  const drink = pick(DRINK_IDS.filter((d) => d !== not));
  const options = possibleWishes(drink);
  // Choose the kind first, so six syrups do not crowd out everything else.
  const kinds = [...new Set(options.map((w) => w.kind))];
  const first = pick(kinds);
  const others = kinds.filter((k) => k !== first);
  const chosen = random() < 0.45 && others.length ? [first, pick(others)] : [first];
  return { drink, wishes: chosen.map((kind) => pick(options.filter((w) => w.kind === kind))) };
}

const ART: Record<ShapeName, Bilingual> = { heart: b('a heart', 'दिल'), tulip: b('a tulip', 'ट्यूलिप'), rosetta: b('a rosetta', 'रोज़ेटा') };
const ROAST = { light: b('light roast', 'हल्का रोस्ट'), dark: b('dark roast', 'गहरा रोस्ट') };

/** The wish as a short note on the ticket. */
export function wishNote(wish: Wish): Bilingual {
  switch (wish.kind) {
    case 'lessSweet': return b('not too sweet', 'मीठा कम');
    case 'flavour': return b(`with ${FLAVOURS[wish.flavour].name.en.toLowerCase()}`, `${FLAVOURS[wish.flavour].name.hi} के साथ`);
    case 'milk': return b(`${MILKS[wish.milk].name.en.toLowerCase()} milk`, `${MILKS[wish.milk].name.hi} दूध`);
    case 'roast': return ROAST[wish.roast];
    case 'art': return b(`${ART[wish.art].en} on top`, `ऊपर ${ART[wish.art].hi}`);
  }
}

/** What the barista says back. `hour` is 0 to 23. */
export function welcome(name: Bilingual, hour: number): Bilingual {
  const [en, hi] = hour < 12 ? ['Good morning', 'सुप्रभात'] : hour < 17 ? ['Good afternoon', 'नमस्कार'] : ['Good evening', 'शुभ संध्या'];
  return b(`${en}, ${name.en}! What can I get you?`, `${hi}, ${name.hi}! क्या बनाऊँ?`);
}

export function orderLine({ drink, wishes }: Order): Bilingual {
  const { name } = DRINKS[drink];
  const notes = wishes.map(wishNote);
  const en = notes.map((n) => n.en).join(', and ');
  return b(`${name.en}, please. ${en[0]!.toUpperCase()}${en.slice(1)}.`, `एक ${name.hi} दीजिए। ${notes.map((n) => n.hi).join(', और ')}।`);
}

export interface Served {
  drink: DrinkId;
  bean: BeanId;
  milk: MilkId;
  pumps: Pumps;
  /** Null when you poured it yourself: nobody argues with that. */
  art: ShapeName | null;
  verdict: Verdict;
  score: number;
}
export interface Reaction {
  /** 1 to 5. */
  hearts: number;
  tip: number;
  line: Bilingual;
}

export function granted(wish: Wish, cup: Served): boolean {
  switch (wish.kind) {
    case 'lessSweet': return totalPumps(cup.pumps) < housePumps(cup.drink);
    case 'flavour': return cup.pumps[wish.flavour] > 0;
    case 'milk': return cup.milk === wish.milk;
    case 'roast': return wish.roast === 'light' ? BEANS[cup.bean].roast <= 2 : BEANS[cup.bean].roast >= 4;
    case 'art': return cup.art === null || cup.art === wish.art;
  }
}

const TIPS = [0, 0, 10, 20, 50];
export function react(order: Order, cup: Served): Reaction {
  const made = cup.score >= 88 ? 5 : cup.score >= 72 ? 4 : cup.score >= 50 ? 3 : 2;
  const right = cup.drink === order.drink;
  const missed = right ? order.wishes.filter((w) => !granted(w, cup)) : [];
  const hearts = right ? Math.max(1, made - missed.length) : Math.max(1, Math.min(2, made - 2));
  const got = DRINKS[cup.drink].name;
  const wanted = DRINKS[order.drink].name;

  let line: Bilingual;
  if (!right) line = b(`Hm, this is the ${got.en.toLowerCase()}. I asked for the ${wanted.en.toLowerCase()}.`, `अरे, यह तो ${got.hi} है। मैंने ${wanted.hi} कहा था।`);
  else if (missed[0]) {
    const note = wishNote(missed[0]);
    line = b(`Nearly! I did ask for this: ${note.en}.`, `बस थोड़ी कसर रह गई! मैंने कहा था: ${note.hi}।`);
  } else if (cup.verdict === 'under') line = b('Just what I ordered, but it is a bit sour.', 'ऑर्डर तो सही है, पर थोड़ी खट्टी है।');
  else if (cup.verdict === 'over') line = b('Just what I ordered, but it is a bit bitter.', 'ऑर्डर तो सही है, पर थोड़ी कड़वी है।');
  else if (hearts === 5) line = b('Oh, that is perfect. Keep the change!', 'वाह, एकदम बढ़िया! छुट्टा रख लीजिए।');
  else line = b('That is good. Thank you!', 'अच्छी बनी है। शुक्रिया!');
  return { hearts, tip: TIPS[hearts - 1]!, line };
}
