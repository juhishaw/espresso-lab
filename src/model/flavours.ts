/** Syrups and spices. Each pump is about 8 ml and 5 g of sugar (spice syrups are lighter). */
import { b, type Bilingual } from '../i18n/bilingual';

export type FlavourId = 'vanilla' | 'caramel' | 'hazelnut' | 'chocolate' | 'cinnamon' | 'cardamom';
export type Pumps = Record<FlavourId, number>;

export interface Flavour {
  name: Bilingual;
  /** What it does in the cup. */
  why: Bilingual;
  colour: string;
  sugar: number;
}

export const FLAVOURS: Record<FlavourId, Flavour> = {
  vanilla: {
    name: b('Vanilla', 'वनीला'), colour: '#c9a45c', sugar: 5,
    why: b('Rounds off sharp edges and makes milk taste sweeter.', 'तीखापन कम करता है और दूध को और मीठा महसूस कराता है।'),
  },
  caramel: {
    name: b('Caramel', 'कैरेमल'), colour: '#a35a1c', sugar: 5,
    why: b('Cooked sugar, so it echoes the roast. Good with medium beans.', 'पकी हुई चीनी, जो रोस्ट के स्वाद से मेल खाती है। मध्यम रोस्ट के साथ अच्छा।'),
  },
  hazelnut: {
    name: b('Hazelnut', 'हेज़लनट'), colour: '#8f6034', sugar: 5,
    why: b('Brings out the nutty side of Brazilian and Colombian coffee.', 'ब्राज़ील और कोलंबिया की कॉफ़ी का मेवे वाला स्वाद उभारता है।'),
  },
  chocolate: {
    name: b('Dark chocolate', 'डार्क चॉकलेट'), colour: '#331a10', sugar: 4,
    why: b('Bitter and rich. Needs a strong shot to stay in balance.', 'कड़वा और गाढ़ा। संतुलन के लिए दमदार शॉट चाहिए।'),
  },
  cinnamon: {
    name: b('Cinnamon', 'दालचीनी'), colour: '#7c3f1b', sugar: 2,
    why: b('Smells sweet without adding much sugar.', 'ज़्यादा चीनी के बिना मीठी ख़ुशबू देती है।'),
  },
  cardamom: {
    name: b('Cardamom', 'इलायची'), colour: '#8f9460', sugar: 2,
    why: b('Bright and cooling. A natural partner for Chikmagalur beans.', 'ताज़ा और ठंडी तासीर। चिकमगलूर की कॉफ़ी के साथ ख़ूब जमती है।'),
  },
};

export const FLAVOUR_IDS = Object.keys(FLAVOURS) as FlavourId[];
/** Per drink, across all flavours. Only a sanity limit: how sweet to go is the player's choice. */
export const MAX_PUMPS = 12;
export const PUMP_ML = 8;
export const noPumps = (): Pumps => ({ vanilla: 0, caramel: 0, hazelnut: 0, chocolate: 0, cinnamon: 0, cardamom: 0 });
export const totalPumps = (pumps: Pumps) => FLAVOUR_IDS.reduce((sum, id) => sum + pumps[id], 0);
/** How sweet the cup is, from its sugar in grams. */
export const sweetness = (grams: number) => (grams === 0 ? 'none' : grams <= 10 ? 'light' : grams <= 20 ? 'sweet' : 'heavy');
export const totalSugar = (pumps: Pumps) => FLAVOUR_IDS.reduce((sum, id) => sum + pumps[id] * FLAVOURS[id].sugar, 0);
