/**
 * Brewing without the machine. Each method is a list of steps, and that list is all the rest
 * of the app needs: the dock reads the words, the barista reads `act`, and the scene draws
 * every brewer from how far each step has got.
 *
 * There are two kinds of step. A `do` step plays once. A `run` step counts up until you stop
 * it, like water going in or minutes passing, and how close you stop to the target is scored.
 */
import { b, type Bilingual } from '../i18n/bilingual';
import type { BeanId } from './beans';
import { clamp } from './extraction';

export type MethodId = 'filter' | 'moka' | 'press' | 'chemex' | 'v60' | 'aeropress' | 'coldbrew';
/** What the barista does with their hands. */
export type Act = 'grind' | 'add' | 'disc' | 'pour' | 'stir' | 'wait' | 'heat' | 'press' | 'assemble' | 'serve' | 'milk' | 'pull' | 'spice';
export type Unit = 'g' | 's' | 'min' | 'h' | 'ml' | 'pulls';

export interface Run {
  unit: Unit;
  target: number;
  /** How far off still counts as right. */
  slack: number;
  /** Units per real second. Waits run faster than life. */
  rate: number;
  max: number;
  from?: number;
  /** Seconds before anything happens, such as water coming to the boil. */
  delay?: number;
  under: Bilingual;
  over: Bilingual;
}
export interface Step {
  id: string;
  act: Act;
  name: Bilingual;
  /** The button that starts it. */
  go: Bilingual;
  why: Bilingual;
  /** Length of a `do` step. */
  seconds?: number;
  run?: Run;
  /** Stays open while you choose, for as long as you like. */
  pick?: boolean;
}
export interface Method {
  name: Bilingual;
  line: Bilingual;
  bean: BeanId;
  /** Right grind for this brewer: a position in GRADES. */
  grade: number;
  dose: number;
  tastes: Bilingual;
  /** What auto-pilot drops in. */
  spice: SpiceId;
  steps: Step[];
}

export const GRADES = [
  { name: b('Fine', 'बारीक'), like: b('like table salt', 'खाने के नमक जैसा') },
  { name: b('Medium-fine', 'मध्यम-बारीक'), like: b('like fine sand', 'महीन रेत जैसा') },
  { name: b('Medium', 'मध्यम'), like: b('like beach sand', 'समुद्र की रेत जैसा') },
  { name: b('Medium-coarse', 'मध्यम-मोटा'), like: b('like rough sand', 'खुरदरी रेत जैसा') },
  { name: b('Coarse', 'मोटा'), like: b('like sea salt', 'समुद्री नमक जैसा') },
] as const;

export type SpiceId = 'cinnamon' | 'anise' | 'cardamom' | 'orange';
export const SPICES: Record<SpiceId, { name: Bilingual; adds: Bilingual }> = {
  cinnamon: { name: b('Cinnamon', 'दालचीनी'), adds: b('sweet, woody warmth', 'मीठी, लकड़ी जैसी गर्माहट') },
  anise: { name: b('Star anise', 'चक्र फूल'), adds: b('a cool liquorice edge', 'मुलेठी जैसी ठंडक') },
  cardamom: { name: b('Cardamom', 'इलायची'), adds: b('a green, floral lift', 'हरी, फूलों जैसी ताज़गी') },
  orange: { name: b('Orange peel', 'संतरे का छिलका'), adds: b('bright citrus', 'चटक खट्टापन') },
};
export const SPICE_IDS = Object.keys(SPICES) as SpiceId[];
export const MAX_SPICES = 2;
/** Every pair has a name of its own. Keys follow the order of SPICE_IDS. */
const BLENDS: Record<string, Bilingual> = {
  cinnamon: b('Cinnamon Hug', 'दालचीनी की झप्पी'), anise: b('Star Gazer', 'तारों की सैर'), cardamom: b('Monsoon Morning', 'मानसून की सुबह'), orange: b('Sunny Side', 'धूप वाली कॉफ़ी'),
  'cinnamon+anise': b('Winter Fire', 'सर्दियों का अलाव'), 'cinnamon+cardamom': b('Grandma’s Kitchen', 'दादी की रसोई'), 'cinnamon+orange': b('Festive Market', 'त्योहार का बाज़ार'),
  'anise+cardamom': b('Midnight Train', 'आधी रात की ट्रेन'), 'anise+orange': b('Comet', 'धूमकेतु'), 'cardamom+orange': b('Garden Party', 'बगीचे की दावत'),
};
/** What the spices made of it, or null for plain coffee. */
export function blendOf(spices: readonly SpiceId[]): { name: Bilingual; adds: Bilingual } | null {
  const own = SPICE_IDS.filter((id) => spices.includes(id));
  const name = BLENDS[own.join('+')];
  if (!name) return null;
  const say = (lang: 'en' | 'hi', and: string) => own.map((id) => SPICES[id].adds[lang]).join(and);
  return { name, adds: b(`The spice adds ${say('en', ' and ')}.`, `मसाले से आई ${say('hi', ' और ')}।`) };
}

const spice: Step = {
  id: 'spice', act: 'spice', pick: true, name: b('Make it yours', 'अपना स्वाद दें'), go: b('Carry on', 'आगे बढ़ें'),
  why: b('Drop in up to two whole spices. They brew along with the coffee.', 'दो तक साबुत मसाले डालें। वे कॉफ़ी के साथ ही पकेंगे।'),
};
const grind = (dose: number, why: Bilingual): Step => ({
  id: 'grind', act: 'grind', name: b('Grind the beans', 'बीन्स पीसें'), go: b('Turn the crank', 'हैंडल घुमाएँ'), why,
  run: { unit: 'g', target: dose, slack: 1, rate: dose / 10, max: dose, under: b('', ''), over: b('', '') },
});
const serve: Step = {
  id: 'serve', act: 'serve', name: b('Pour a cup', 'कप में डालें'), go: b('Pour it', 'डालें'), seconds: 4.4,
  why: b('Pour all of it now. Coffee left on its grounds keeps brewing and turns bitter.', 'अभी पूरा डाल दें। पाउडर पर छूटी कॉफ़ी पकती रहती है और कड़वी हो जाती है।'),
};

export const METHODS: Record<MethodId, Method> = {
  filter: {
    name: b('Filter coffee', 'फ़िल्टर कॉफ़ी'), line: b('South Indian, with hot milk', 'दक्षिण भारतीय, गर्म दूध के साथ'),
    bean: 'chikmagalur', grade: 0, dose: 20,
    tastes: b('Thick, sweet and frothy, with a little chicory underneath.', 'गाढ़ी, मीठी और झागदार, पीछे हल्की चिकोरी।'),
    spice: 'cardamom',
    steps: [
      grind(20, b('A fine grind holds the water back, so the decoction comes out thick.', 'बारीक पिसाई पानी को रोकती है, इसलिए काढ़ा गाढ़ा बनता है।')),
      { id: 'add', act: 'add', name: b('Fill the top cup', 'ऊपर का कप भरें'), go: b('Add the coffee', 'कॉफ़ी डालें'), seconds: 3.2, why: b('The top cup has tiny holes in its floor. Many homes mix in some chicory for body.', 'ऊपर के कप के तले में बारीक छेद होते हैं। कई घरों में गाढ़ेपन के लिए चिकोरी मिलाते हैं।') },
      spice,
      { id: 'disc', act: 'disc', name: b('Press it level', 'दबाकर बराबर करें'), go: b('Press gently', 'हल्के से दबाएँ'), seconds: 2.8, why: b('The umbrella disc keeps the bed flat, so water goes through all of it evenly.', 'छतरी वाली डिस्क परत को समतल रखती है, ताकि पानी हर जगह बराबर गुज़रे।') },
      { id: 'pour', act: 'pour', name: b('Add hot water', 'गर्म पानी डालें'), go: b('Start pouring', 'डालना शुरू करें'), why: b('Just off the boil, and only a little. This is a concentrate.', 'उबाल से बस ज़रा ठंडा, और थोड़ा ही। यह गाढ़ा काढ़ा है।'),
        run: { unit: 'g', target: 100, slack: 8, rate: 20, max: 150, under: b('Too little water, so the decoction is harsh.', 'पानी कम था, इसलिए काढ़ा तीखा है।'), over: b('Too much water, so the decoction is weak.', 'पानी ज़्यादा था, इसलिए काढ़ा हल्का है।') } },
      { id: 'drip', act: 'wait', name: b('Let it drip', 'टपकने दें'), go: b('Put the lid on', 'ढक्कन लगाएँ'), why: b('Gravity does the work, one drop at a time. Fifteen minutes is worth the wait.', 'काम गुरुत्वाकर्षण करता है, एक-एक बूँद। पंद्रह मिनट का इंतज़ार वसूल है।'),
        run: { unit: 'min', target: 15, slack: 1.5, rate: 2.2, max: 22, under: b('Stopped early, with the best of it still in the filter.', 'जल्दी रोक दिया, असली स्वाद फ़िल्टर में ही रह गया।'), over: b('Left too long, and the decoction went cold.', 'बहुत देर छोड़ा, काढ़ा ठंडा हो गया।') } },
      { id: 'decoction', act: 'serve', name: b('Pour the decoction', 'काढ़ा डालें'), go: b('Pour it', 'डालें'), seconds: 4.4, why: b('It goes into the davara, the wide steel bowl.', 'यह डबरा में जाता है, यानी चौड़े स्टील के कटोरे में।') },
      { id: 'milk', act: 'milk', name: b('Add hot milk and sugar', 'गर्म दूध और चीनी डालें'), go: b('Add the milk', 'दूध डालें'), seconds: 3.4, why: b('About three parts milk to one part decoction.', 'लगभग तीन हिस्से दूध, एक हिस्सा काढ़ा।') },
      { id: 'pull', act: 'pull', name: b('Pull it by the metre', 'ऊँचाई से फेंटें'), go: b('Start pouring', 'डालना शुरू करें'), why: b('Pouring from a height cools the coffee, mixes the sugar and builds the froth.', 'ऊँचाई से डालने पर कॉफ़ी ठंडी होती है, चीनी घुलती है और झाग बनता है।'),
        run: { unit: 'pulls', target: 5, slack: 1, rate: 0.75, max: 9, under: b('Too few pours, so there is hardly any froth.', 'कम बार फेंटा, इसलिए झाग लगभग नहीं है।'), over: b('Too many pours, and it cooled down.', 'ज़्यादा बार फेंटा, कॉफ़ी ठंडी हो गई।') } },
    ],
  },
  moka: {
    name: b('Moka pot', 'मोका पॉट'), line: b('Strong, made on the stove', 'तेज़, चूल्हे पर बनी'),
    bean: 'brazil', grade: 1, dose: 18,
    tastes: b('Strong and syrupy, with roasted nuts and dark chocolate.', 'तेज़ और गाढ़ी, भुने मेवे और डार्क चॉकलेट के साथ।'),
    spice: 'cinnamon',
    steps: [
      grind(18, b('A little coarser than espresso. Powder would block the filter.', 'एस्प्रेसो से थोड़ा मोटा। बहुत बारीक पाउडर फ़िल्टर बंद कर देगा।')),
      { id: 'pour', act: 'pour', name: b('Fill the base', 'निचला हिस्सा भरें'), go: b('Start pouring', 'डालना शुरू करें'), why: b('Stop just under the safety valve. Hot water means less time on the flame.', 'सेफ़्टी वाल्व के ठीक नीचे रुकें। गर्म पानी हो तो आँच पर कम समय लगता है।'),
        run: { unit: 'ml', target: 150, slack: 10, rate: 30, max: 210, under: b('The base was low, so steam came through early.', 'नीचे पानी कम था, इसलिए भाप जल्दी आ गई।'), over: b('Water covered the safety valve. Always leave it clear.', 'पानी सेफ़्टी वाल्व के ऊपर चला गया। उसे हमेशा खुला रखें।') } },
      { id: 'add', act: 'add', name: b('Fill the basket', 'बास्केट भरें'), go: b('Add the coffee', 'कॉफ़ी डालें'), seconds: 3.2, why: b('Level it off, but never tamp. The pot has very little pressure.', 'बराबर करें, पर दबाएँ नहीं। इस पॉट में दबाव बहुत कम होता है।') },
      spice,
      { id: 'assemble', act: 'assemble', name: b('Screw it together', 'कसकर बंद करें'), go: b('Put the top on', 'ऊपर का हिस्सा लगाएँ'), seconds: 3, why: b('A tight seal pushes the water up instead of out of the sides.', 'कसी हुई सील पानी को ऊपर भेजती है, किनारों से बाहर नहीं।') },
      { id: 'heat', act: 'heat', name: b('Low flame', 'धीमी आँच'), go: b('Light the stove', 'चूल्हा जलाएँ'), why: b('Steam in the base pushes water up through the coffee. Take it off as it starts to sputter.', 'नीचे की भाप पानी को कॉफ़ी से होकर ऊपर धकेलती है। फड़फड़ाने लगे तो उतार लें।'),
        run: { unit: 'ml', target: 110, slack: 10, rate: 16, max: 145, delay: 2.2, under: b('Taken off too soon, so it is thin and sour.', 'जल्दी उतार लिया, इसलिए पतली और खट्टी है।'), over: b('It sputtered too long and tastes burnt.', 'देर तक फड़फड़ाती रही, जला हुआ स्वाद है।') } },
      serve,
    ],
  },
  press: {
    name: b('French press', 'फ़्रेंच प्रेस'), line: b('Full and round, very forgiving', 'भरपूर और गोल, आसान भी'),
    bean: 'sumatra', grade: 4, dose: 30,
    tastes: b('Heavy and smooth, with cedar and dark chocolate. The metal filter keeps the oils.', 'भारी और मुलायम, देवदार और डार्क चॉकलेट के साथ। धातु का फ़िल्टर तेल को रहने देता है।'),
    spice: 'anise',
    steps: [
      grind(30, b('Coarse bits stay behind the metal filter and give up flavour slowly.', 'मोटे दाने धातु के फ़िल्टर से रुकते हैं और धीरे-धीरे स्वाद देते हैं।')),
      { id: 'add', act: 'add', name: b('Add the coffee', 'कॉफ़ी डालें'), go: b('Tip it in', 'डालें'), seconds: 3.2, why: b('30 g of coffee for 500 g of water, about 1 to 17.', '500 ग्राम पानी के लिए 30 ग्राम कॉफ़ी, लगभग 1 और 17 का अनुपात।') },
      spice,
      { id: 'pour', act: 'pour', name: b('Pour the water', 'पानी डालें'), go: b('Start pouring', 'डालना शुरू करें'), why: b('Around 94 °C. Wet every bit of coffee.', 'लगभग 94 °C। हर दाना भीगना चाहिए।'),
        run: { unit: 'g', target: 500, slack: 25, rate: 85, max: 620, under: b('Too little water made it heavy and strong.', 'पानी कम था, इसलिए भारी और तेज़ बनी।'), over: b('Too much water made it thin.', 'पानी ज़्यादा था, इसलिए पतली बनी।') } },
      { id: 'stir', act: 'stir', name: b('Break the crust', 'ऊपरी परत तोड़ें'), go: b('Stir', 'चलाएँ'), seconds: 3, why: b('Fresh coffee floats on its own gas. A stir sinks it, so all of it brews.', 'ताज़ी कॉफ़ी अपनी गैस पर तैरती है। चलाने से वह डूबती है और पूरी पकती है।') },
      { id: 'steep', act: 'wait', name: b('Let it steep', 'भीगने दें'), go: b('Start the timer', 'टाइमर शुरू करें'), why: b('Four minutes. The coffee just sits in the water, which is why this method is so easy.', 'चार मिनट। कॉफ़ी बस पानी में रहती है, इसीलिए यह तरीका इतना आसान है।'),
        run: { unit: 's', target: 240, slack: 20, rate: 34, max: 400, under: b('Not enough time, so it tastes sour and weak.', 'समय कम मिला, इसलिए खट्टी और हल्की है।'), over: b('Steeped too long, so it turned bitter.', 'बहुत देर भीगी, इसलिए कड़वी हो गई।') } },
      { id: 'press', act: 'press', name: b('Press slowly', 'धीरे से दबाएँ'), go: b('Push the plunger', 'प्लंजर दबाएँ'), seconds: 4.6, why: b('Use only the weight of your arm. If it fights back, the grind was too fine.', 'बस हाथ का वज़न काफ़ी है। ज़ोर लगे तो पिसाई ज़्यादा बारीक थी।') },
      serve,
    ],
  },
  chemex: {
    name: b('Chemex', 'केमेक्स'), line: b('Light and very clean', 'हल्की और बहुत साफ़'),
    bean: 'ethiopia', grade: 3, dose: 30,
    tastes: b('Clear and tea-like, with jasmine and lemon. The thick paper catches the oils.', 'साफ़ और चाय जैसी, चमेली और नींबू के साथ। मोटा काग़ज़ तेल रोक लेता है।'),
    spice: 'orange',
    steps: [
      grind(30, b('The paper is thick and slow, so the grind goes a little coarser.', 'काग़ज़ मोटा और धीमा है, इसलिए पिसाई थोड़ी मोटी रखते हैं।')),
      { id: 'rinse', act: 'pour', name: b('Rinse the paper', 'काग़ज़ धोएँ'), go: b('Rinse', 'धोएँ'), seconds: 3.4, why: b('Hot water washes out the papery taste and warms the glass.', 'गर्म पानी काग़ज़ का स्वाद हटाता है और काँच गर्म करता है।') },
      { id: 'add', act: 'add', name: b('Add the coffee', 'कॉफ़ी डालें'), go: b('Tip it in', 'डालें'), seconds: 3.2, why: b('Shake it level, so water does not find a short cut.', 'हिलाकर बराबर करें, ताकि पानी छोटा रास्ता न ढूँढे।') },
      spice,
      { id: 'bloom', act: 'pour', name: b('Bloom', 'ब्लूम'), go: b('Start pouring', 'डालना शुरू करें'), why: b('Twice the weight of the coffee in water. Gas bubbles out and makes room for the rest.', 'कॉफ़ी के वज़न का दोगुना पानी। गैस निकलती है और बाकी पानी के लिए जगह बनती है।'),
        run: { unit: 'g', target: 60, slack: 8, rate: 15, max: 110, under: b('The bloom was too small to wet all the coffee.', 'ब्लूम में पानी कम था, सारी कॉफ़ी नहीं भीगी।'), over: b('The bloom was flooded, so flavour washed past.', 'ब्लूम में पानी ज़्यादा था, स्वाद बह गया।') } },
      { id: 'rest', act: 'wait', name: b('Let it bubble', 'बुलबुले उठने दें'), go: b('Start the timer', 'टाइमर शुरू करें'), why: b('About 45 seconds. The fresher the beans, the bigger the bubbles.', 'लगभग 45 सेकंड। बीन्स जितनी ताज़ी, बुलबुले उतने बड़े।'),
        run: { unit: 's', target: 45, slack: 8, rate: 9, max: 90, under: b('Gas was still escaping and pushed the water away.', 'गैस अभी निकल रही थी और पानी को दूर धकेलती रही।'), over: b('The bed dried out and cooled.', 'परत सूखकर ठंडी हो गई।') } },
      { id: 'pour', act: 'pour', name: b('Pour in circles', 'गोल-गोल डालें'), go: b('Start pouring', 'डालना शुरू करें'), why: b('Slow circles from the middle outwards, and stay off the paper.', 'बीच से बाहर की ओर धीमे गोले, काग़ज़ को न छुएँ।'),
        run: { unit: 'g', from: 60, target: 500, slack: 20, rate: 70, max: 610, under: b('Too little water made it strong and sharp.', 'पानी कम था, इसलिए तेज़ और तीखी बनी।'), over: b('Too much water washed it out.', 'पानी ज़्यादा था, इसलिए फीकी बनी।') } },
      { id: 'drain', act: 'wait', name: b('Let it draw down', 'नीचे उतरने दें'), go: b('Wait for it', 'इंतज़ार करें'), seconds: 4.5, why: b('A flat bed at the end means the water went through evenly.', 'आख़िर में समतल परत का मतलब है पानी बराबर गुज़रा।') },
      serve,
    ],
  },
  v60: {
    name: b('V60', 'V60'), line: b('Quick, bright and fruity', 'झटपट, चटक और फलों वाली'),
    bean: 'kenya', grade: 2, dose: 20,
    tastes: b('Bright and juicy, with blackcurrant and grapefruit.', 'चटक और रसीली, काले करंट और चकोतरे के साथ।'),
    spice: 'orange',
    steps: [
      grind(20, b('Medium, so the water takes about three minutes to run through.', 'मध्यम, ताकि पानी को गुज़रने में लगभग तीन मिनट लगें।')),
      { id: 'rinse', act: 'pour', name: b('Rinse the paper', 'काग़ज़ धोएँ'), go: b('Rinse', 'धोएँ'), seconds: 3.4, why: b('It sticks the paper to the cone and warms everything up.', 'इससे काग़ज़ कोन से चिपकता है और सब कुछ गर्म हो जाता है।') },
      { id: 'add', act: 'add', name: b('Add the coffee', 'कॉफ़ी डालें'), go: b('Tip it in', 'डालें'), seconds: 3.2, why: b('The spiral ridges inside let air escape, so the water runs freely.', 'अंदर की घुमावदार धारियों से हवा निकलती है, इसलिए पानी आराम से बहता है।') },
      spice,
      { id: 'bloom', act: 'pour', name: b('Bloom', 'ब्लूम'), go: b('Start pouring', 'डालना शुरू करें'), why: b('Just enough to wet it all. Watch it swell and bubble.', 'बस इतना कि सब भीग जाए। इसे फूलते और बुलबुले उठते देखें।'),
        run: { unit: 'g', target: 45, slack: 7, rate: 12, max: 90, under: b('The bloom was too small to wet all the coffee.', 'ब्लूम में पानी कम था, सारी कॉफ़ी नहीं भीगी।'), over: b('The bloom was flooded, so flavour washed past.', 'ब्लूम में पानी ज़्यादा था, स्वाद बह गया।') } },
      { id: 'rest', act: 'wait', name: b('Let it bubble', 'बुलबुले उठने दें'), go: b('Start the timer', 'टाइमर शुरू करें'), why: b('About 30 seconds.', 'लगभग 30 सेकंड।'),
        run: { unit: 's', target: 30, slack: 6, rate: 7, max: 65, under: b('Gas was still escaping and pushed the water away.', 'गैस अभी निकल रही थी और पानी को दूर धकेलती रही।'), over: b('The bed dried out and cooled.', 'परत सूखकर ठंडी हो गई।') } },
      { id: 'pour', act: 'pour', name: b('Pour in circles', 'गोल-गोल डालें'), go: b('Start pouring', 'डालना शुरू करें'), why: b('A thin, steady stream. The big hole means your pour sets the speed.', 'पतली, एक जैसी धार। नीचे का छेद बड़ा है, इसलिए रफ़्तार आपके हाथ में है।'),
        run: { unit: 'g', from: 45, target: 320, slack: 14, rate: 46, max: 400, under: b('Too little water made it strong and sharp.', 'पानी कम था, इसलिए तेज़ और तीखी बनी।'), over: b('Too much water washed it out.', 'पानी ज़्यादा था, इसलिए फीकी बनी।') } },
      { id: 'drain', act: 'wait', name: b('Let it draw down', 'नीचे उतरने दें'), go: b('Wait for it', 'इंतज़ार करें'), seconds: 4, why: b('A flat bed at the end means the water went through evenly.', 'आख़िर में समतल परत का मतलब है पानी बराबर गुज़रा।') },
      serve,
    ],
  },
  aeropress: {
    name: b('AeroPress', 'एयरोप्रेस'), line: b('Fast, clean, hard to get wrong', 'तेज़, साफ़, ग़लती की गुंजाइश कम'),
    bean: 'colombia', grade: 1, dose: 15,
    tastes: b('Smooth and sweet, with caramel and red apple.', 'मुलायम और मीठी, कैरेमल और लाल सेब के साथ।'),
    spice: 'cinnamon',
    steps: [
      grind(15, b('Finer than for a paper cone. The press does the pushing, so it will not clog.', 'काग़ज़ के कोन से बारीक। दबाव हाथ का होता है, इसलिए यह अटकती नहीं।')),
      { id: 'add', act: 'add', name: b('Fill the tube', 'ट्यूब भरें'), go: b('Tip it in', 'डालें'), seconds: 3.2, why: b('A paper disc sits in the cap below and keeps the cup clean.', 'नीचे के ढक्कन में काग़ज़ की डिस्क होती है, जो कॉफ़ी को साफ़ रखती है।') },
      spice,
      { id: 'pour', act: 'pour', name: b('Pour the water', 'पानी डालें'), go: b('Start pouring', 'डालना शुरू करें'), why: b('Around 88 °C, cooler than most. It keeps things sweet.', 'लगभग 88 °C, बाकी तरीकों से ठंडा। इससे मिठास बनी रहती है।'),
        run: { unit: 'g', target: 220, slack: 12, rate: 38, max: 270, under: b('Too little water made it heavy and strong.', 'पानी कम था, इसलिए भारी और तेज़ बनी।'), over: b('Too much water made it thin.', 'पानी ज़्यादा था, इसलिए पतली बनी।') } },
      { id: 'stir', act: 'stir', name: b('Give it a stir', 'चलाएँ'), go: b('Stir', 'चलाएँ'), seconds: 3, why: b('A few turns, so no dry coffee is left on top.', 'कुछ बार घुमाएँ, ताकि ऊपर सूखी कॉफ़ी न रहे।') },
      { id: 'steep', act: 'wait', name: b('Let it steep', 'भीगने दें'), go: b('Start the timer', 'टाइमर शुरू करें'), why: b('A minute and a half is plenty.', 'डेढ़ मिनट काफ़ी है।'),
        run: { unit: 's', target: 90, slack: 12, rate: 14, max: 170, under: b('Not enough time, so it tastes sour and weak.', 'समय कम मिला, इसलिए खट्टी और हल्की है।'), over: b('Steeped too long, so it turned bitter.', 'बहुत देर भीगी, इसलिए कड़वी हो गई।') } },
      { id: 'press', act: 'press', name: b('Press slowly', 'धीरे से दबाएँ'), go: b('Push the plunger', 'प्लंजर दबाएँ'), seconds: 4.6, why: b('Air pushes the coffee through the paper. Stop when it hisses.', 'हवा कॉफ़ी को काग़ज़ से धकेलती है। फुफकार सुनाई दे तो रुकें।') },
      serve,
    ],
  },
  coldbrew: {
    name: b('Cold brew', 'कोल्ड ब्रू'), line: b('Slow, sweet, over ice', 'धीमी, मीठी, बर्फ़ पर'),
    bean: 'brazil', grade: 4, dose: 60,
    tastes: b('Round and chocolatey, with hardly any bitterness.', 'गोल और चॉकलेट जैसी, कड़वाहट लगभग नहीं।'),
    spice: 'cinnamon',
    steps: [
      grind(60, b('Coarse, because it will sit in water all night.', 'मोटा, क्योंकि यह पूरी रात पानी में रहेगी।')),
      { id: 'add', act: 'add', name: b('Fill the basket', 'बास्केट भरें'), go: b('Tip it in', 'डालें'), seconds: 3.2, why: b('The fine mesh keeps the grounds together, so there is nothing to strain later.', 'बारीक जाली कॉफ़ी को थामे रखती है, इसलिए बाद में छानना नहीं पड़ता।') },
      spice,
      { id: 'pour', act: 'pour', name: b('Pour cold water', 'ठंडा पानी डालें'), go: b('Start pouring', 'डालना शुरू करें'), why: b('Cold water pulls out the sweetness slowly and leaves most of the bitterness behind.', 'ठंडा पानी मिठास धीरे-धीरे निकालता है और ज़्यादातर कड़वाहट छोड़ देता है।'),
        run: { unit: 'g', target: 700, slack: 35, rate: 120, max: 840, under: b('Too little water made it heavy and strong.', 'पानी कम था, इसलिए भारी और तेज़ बनी।'), over: b('Too much water made it thin.', 'पानी ज़्यादा था, इसलिए पतली बनी।') } },
      { id: 'steep', act: 'wait', name: b('Leave it overnight', 'रात भर छोड़ दें'), go: b('Good night', 'शुभ रात्रि'), why: b('Sixteen hours in the fridge. Time does what heat usually does.', 'फ़्रिज में सोलह घंटे। जो काम गर्मी करती है, यहाँ समय करता है।'),
        run: { unit: 'h', target: 16, slack: 2, rate: 2.2, max: 28, under: b('Woken too early, so it is thin and sour.', 'जल्दी निकाल ली, इसलिए पतली और खट्टी है।'), over: b('Left too long, so it tastes woody.', 'बहुत देर छोड़ी, इसलिए लकड़ी जैसा स्वाद है।') } },
      { ...serve, name: b('Pour over ice', 'बर्फ़ पर डालें'), why: b('It is strong, so let the ice melt a little first.', 'यह तेज़ होती है, पहले बर्फ़ को थोड़ा पिघलने दें।') },
    ],
  },
};
export const METHOD_IDS = Object.keys(METHODS) as MethodId[];

export interface Brewed {
  score: number;
  /** The most useful thing to change, or null for a perfect cup. */
  tip: Bilingual | null;
}

/** Marks lost for each thing that went wrong. The biggest one becomes the tip. */
export function judgeBrew(id: MethodId, grade: number, values: Record<string, number>): Brewed {
  const method = METHODS[id];
  const off = grade - method.grade;
  const faults: { cost: number; tip: Bilingual }[] = [];
  if (off < 0) faults.push({ cost: 6 + 12 * -off, tip: b('The grind was too fine, so it came out bitter and muddy.', 'पिसाई ज़्यादा बारीक थी, इसलिए कड़वी और गदली बनी।') });
  if (off > 0) faults.push({ cost: 6 + 12 * off, tip: b('The grind was too coarse, so it came out thin and sour.', 'पिसाई ज़्यादा मोटी थी, इसलिए पतली और खट्टी बनी।') });
  for (const { id: step, act, run } of method.steps) {
    if (!run || act === 'grind') continue;
    const miss = (values[step] ?? 0) - run.target;
    const share = Math.max(0, Math.abs(miss) - run.slack) / run.target;
    if (share > 0) faults.push({ cost: clamp(4 + share * 70, 0, 30), tip: miss < 0 ? run.under : run.over });
  }
  faults.sort((x, y) => y.cost - x.cost);
  return { score: Math.round(clamp(100 - faults.reduce((sum, f) => sum + f.cost, 0), 5, 100)), tip: faults[0]?.tip ?? null };
}
