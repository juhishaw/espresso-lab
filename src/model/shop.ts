/** What tips can buy: a new look for the barista, and things for the bar. One item per slot is in use. */
import { b, type Bilingual } from '../i18n/bilingual';

export const SLOTS = ['overalls', 'cap', 'hair', 'face', 'extra', 'plant', 'lamp', 'cups', 'walls'] as const;
export type Slot = (typeof SLOTS)[number];
export interface Good {
  slot: Slot;
  name: Bilingual;
  /** In rupees. Free ones are yours from the start. */
  price: number;
  colour?: string;
}
export const GOODS = {
  cocoa: { slot: 'overalls', name: b('Cinnamon overalls', 'दालचीनी डंगरी'), price: 0, colour: '#a55c2c' },
  olive: { slot: 'overalls', name: b('Olive overalls', 'ज़ैतूनी डंगरी'), price: 60, colour: '#73753f' },
  indigo: { slot: 'overalls', name: b('Indigo overalls', 'नील डंगरी'), price: 60, colour: '#3b5877' },
  rose: { slot: 'overalls', name: b('Rose overalls', 'गुलाबी डंगरी'), price: 80, colour: '#b9676b' },
  flat: { slot: 'cap', name: b('Espresso cap', 'एस्प्रेसो टोपी'), price: 0, colour: '#4f2b17' },
  mustard: { slot: 'cap', name: b('Mustard cap', 'सरसों टोपी'), price: 40, colour: '#d29a31' },
  beret: { slot: 'cap', name: b('Red beret', 'लाल बेरे'), price: 90, colour: '#a83a2e' },
  short: { slot: 'hair', name: b('Short hair', 'छोटे बाल'), price: 0 },
  bun: { slot: 'hair', name: b('Top bun', 'जूड़ा'), price: 50 },
  curls: { slot: 'hair', name: b('Big curls', 'घुँघराले बाल'), price: 60 },
  bare: { slot: 'face', name: b('No glasses', 'बिना चश्मा'), price: 0 },
  glasses: { slot: 'face', name: b('Round glasses', 'गोल चश्मा'), price: 70, colour: '#c79a55' },
  none: { slot: 'extra', name: b('Nothing extra', 'कुछ नहीं'), price: 0 },
  bow: { slot: 'extra', name: b('Bow tie', 'बो टाई'), price: 30, colour: '#a83a2e' },
  hoops: { slot: 'extra', name: b('Gold earrings', 'सोने की बालियाँ'), price: 40, colour: '#d9a441' },
  scarf: { slot: 'extra', name: b('Marigold scarf', 'गेंदा दुपट्टा'), price: 60, colour: '#e08a1e' },
  noPlant: { slot: 'plant', name: b('No plant', 'पौधा नहीं'), price: 0 },
  tulsi: { slot: 'plant', name: b('Tulsi pot', 'तुलसी का गमला'), price: 30, colour: '#5d7f3c' },
  monstera: { slot: 'plant', name: b('Monstera', 'मॉन्स्टेरा'), price: 80, colour: '#3f6b45' },
  noLamp: { slot: 'lamp', name: b('No lamp', 'लैंप नहीं'), price: 0 },
  diya: { slot: 'lamp', name: b('Row of diyas', 'दीयों की कतार'), price: 60, colour: '#b9603a' },
  pendant: { slot: 'lamp', name: b('Brass lamps', 'पीतल के लैंप'), price: 100, colour: '#c79a55' },
  white: { slot: 'cups', name: b('Cream cups', 'क्रीम कप'), price: 0, colour: '#efe7da' },
  clay: { slot: 'cups', name: b('Clay cups', 'मिट्टी के कप'), price: 50, colour: '#b9693f' },
  blue: { slot: 'cups', name: b('Jaipur blue cups', 'जयपुरी नीले कप'), price: 70, colour: '#3f6c92' },
  cream: { slot: 'walls', name: b('Cream walls', 'क्रीम दीवारें'), price: 0, colour: '#f0e4d2' },
  sage: { slot: 'walls', name: b('Sage walls', 'हल्की हरी दीवारें'), price: 90, colour: '#b9c4a4' },
  sunset: { slot: 'walls', name: b('Sunset walls', 'शाम के रंग की दीवारें'), price: 120, colour: '#e6b18f' },
} satisfies Record<string, Good>;
export type GoodId = keyof typeof GOODS;
export const GOOD_IDS = Object.keys(GOODS) as GoodId[];
export const good = (id: GoodId): Good => GOODS[id];
export const inSlot = (slot: Slot) => GOOD_IDS.filter((id) => GOODS[id].slot === slot);

export type Wearing = Record<Slot, GoodId>;
/** The free one in each slot. */
export const STARTER = Object.fromEntries(SLOTS.map((s) => [s, inSlot(s).find((id) => GOODS[id].price === 0)!])) as Wearing;
