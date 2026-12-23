/**
 * The beans. Each one changes the physics as well as the tasting notes: light roasts are
 * dense and give up flavour slowly, dark roasts are brittle and dissolve fast.
 */
import { b, type Bilingual } from '../i18n/bilingual';

export type BeanId = 'ethiopia' | 'kenya' | 'colombia' | 'chikmagalur' | 'brazil' | 'sumatra';

export interface Bean {
  name: Bilingual;
  region: Bilingual;
  roastName: Bilingual;
  /** 1 (light) to 5 (dark). */
  roast: 1 | 2 | 3 | 4 | 5;
  process: Bilingual;
  altitude: string;
  /** Cup character, 1 to 5. */
  acidity: number;
  body: number;
  sweetness: number;
  flavours: [Bilingual, Bilingual, Bilingual, Bilingual];
  about: Bilingual;
  /** Dissolution speed and puck permeability, relative to the Colombian bean. */
  solubility: number;
  permeability: number;
  /** The roaster's suggested starting point. A test checks each one makes a god shot. */
  start: { grind: number; temperature: number };
  /** Colour of the roasted bean, for the 3D hopper. */
  colour: string;
}

export const BEANS: Record<BeanId, Bean> = {
  ethiopia: {
    name: b('Yirgacheffe', 'यिर्गाचेफ़े'),
    region: b('Gedeo, Ethiopia', 'गेडेओ, इथियोपिया'),
    roastName: b('Light', 'हल्का'),
    roast: 1,
    process: b('Washed', 'धुली हुई'),
    altitude: '1,900–2,200 m',
    acidity: 5, body: 2, sweetness: 4,
    flavours: [b('jasmine', 'चमेली'), b('bergamot', 'बरगमोट'), b('lemon zest', 'नींबू का छिलका'), b('apricot', 'ख़ुबानी')],
    about: b(
      'High, cool farms ripen the cherry slowly, which builds floral and citrus acids. A light roast keeps them.',
      'ऊँचे, ठंडे खेतों में फल धीरे पकता है, इसलिए फूलों और खट्टे फलों की ख़ुशबू बनती है। हल्का रोस्ट उसे बचाए रखता है।',
    ),
    solubility: 0.88, permeability: 0.96,
    start: { grind: 305, temperature: 95 },
    colour: '#8a5a34',
  },
  kenya: {
    name: b('Nyeri AA', 'न्येरी AA'),
    region: b('Nyeri, Kenya', 'न्येरी, केन्या'),
    roastName: b('Medium-light', 'मध्यम-हल्का'),
    roast: 2,
    process: b('Double washed', 'दो बार धुली'),
    altitude: '1,700–1,900 m',
    acidity: 5, body: 3, sweetness: 4,
    flavours: [b('blackcurrant', 'काला करंट'), b('grapefruit', 'चकोतरा'), b('tomato leaf', 'टमाटर की पत्ती'), b('brown sugar', 'ब्राउन शुगर')],
    about: b(
      'Volcanic soil and a second wash give Kenyan coffee its sharp, juicy, blackcurrant character.',
      'ज्वालामुखी मिट्टी और दोहरी धुलाई से केन्या की कॉफ़ी में तीखा, रसीला स्वाद आता है।',
    ),
    solubility: 0.93, permeability: 0.98,
    start: { grind: 305, temperature: 94 },
    colour: '#74462a',
  },
  colombia: {
    name: b('Huila', 'उइला'),
    region: b('Huila, Colombia', 'उइला, कोलंबिया'),
    roastName: b('Medium', 'मध्यम'),
    roast: 3,
    process: b('Washed', 'धुली हुई'),
    altitude: '1,500–1,800 m',
    acidity: 3, body: 3, sweetness: 5,
    flavours: [b('caramel', 'कैरेमल'), b('red apple', 'लाल सेब'), b('milk chocolate', 'मिल्क चॉकलेट'), b('orange', 'संतरा')],
    about: b(
      'The all-rounder. Balanced acidity and sweetness make it forgiving, so it is a good bean to learn on.',
      'हर काम के लिए बढ़िया। खटास और मिठास बराबर है, इसलिए सीखने के लिए यह अच्छी कॉफ़ी है।',
    ),
    solubility: 1, permeability: 1,
    start: { grind: 300, temperature: 93 },
    colour: '#5b3420',
  },
  chikmagalur: {
    name: b('Chikmagalur', 'चिकमगलूर'),
    region: b('Karnataka, India', 'कर्नाटक, भारत'),
    roastName: b('Medium-dark', 'मध्यम-गहरा'),
    roast: 4,
    process: b('Washed, shade-grown', 'धुली हुई, छाँव में उगी'),
    altitude: '1,000–1,500 m',
    acidity: 2, body: 4, sweetness: 4,
    flavours: [b('cocoa', 'कोको'), b('black pepper', 'काली मिर्च'), b('cardamom', 'इलायची'), b('jaggery', 'गुड़')],
    about: b(
      'Grown under shade trees beside pepper and cardamom, where Indian coffee began. Low acidity, round body, gentle spice.',
      'काली मिर्च और इलायची के साथ पेड़ों की छाँव में उगती है। भारत में कॉफ़ी यहीं से शुरू हुई। कम खटास, भरा स्वाद, हल्का मसाला।',
    ),
    solubility: 1.07, permeability: 1,
    start: { grind: 300, temperature: 92 },
    colour: '#452616',
  },
  brazil: {
    name: b('Cerrado', 'सेराडो'),
    region: b('Minas Gerais, Brazil', 'मिनास जेराइस, ब्राज़ील'),
    roastName: b('Medium-dark', 'मध्यम-गहरा'),
    roast: 4,
    process: b('Natural', 'धूप में सुखाई'),
    altitude: '900–1,250 m',
    acidity: 1, body: 5, sweetness: 4,
    flavours: [b('hazelnut', 'हेज़लनट'), b('dark chocolate', 'डार्क चॉकलेट'), b('peanut butter', 'पीनट बटर'), b('dried fig', 'सूखा अंजीर')],
    about: b(
      'Dried inside the fruit, so sugars soak into the seed. Nutty and heavy, it stays clear through milk.',
      'फल के अंदर ही सुखाई जाती है, इसलिए मिठास दाने में उतर जाती है। मेवे जैसा गाढ़ा स्वाद, जो दूध में भी दबता नहीं।',
    ),
    solubility: 1.1, permeability: 1.02,
    start: { grind: 300, temperature: 91.5 },
    colour: '#402213',
  },
  sumatra: {
    name: b('Mandheling', 'मांडेलिंग'),
    region: b('North Sumatra, Indonesia', 'उत्तरी सुमात्रा, इंडोनेशिया'),
    roastName: b('Dark', 'गहरा'),
    roast: 5,
    process: b('Wet-hulled', 'गीली छिलाई'),
    altitude: '1,100–1,500 m',
    acidity: 1, body: 5, sweetness: 3,
    flavours: [b('cedar', 'देवदार'), b('dark cocoa', 'गहरा कोको'), b('tobacco', 'तंबाकू'), b('molasses', 'राब')],
    about: b(
      'Hulled while still damp, which gives an earthy, heavy cup. Dark roasts dissolve quickly, so use cooler water.',
      'नमी रहते ही छिलका उतारा जाता है, इसलिए स्वाद मिट्टी जैसा और भारी होता है। गहरा रोस्ट जल्दी घुलता है, इसलिए पानी थोड़ा ठंडा रखें।',
    ),
    solubility: 1.2, permeability: 1.05,
    start: { grind: 295, temperature: 90 },
    colour: '#2b160d',
  },
};

export const BEAN_IDS = Object.keys(BEANS) as BeanId[];
