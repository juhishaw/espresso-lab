import { useT } from '../i18n/useT';
import { DRINKS } from '../model/drinks';
import { scoreDrink } from '../model/scoring';
import { orderLine } from '../model/customers';
import { guestAt, useGuest } from '../store/useGuest';
import { METHODS } from '../model/brew';
import { stepNow, useBrew } from '../store/useBrew';
import { useOrder } from '../store/useOrder';
import { useHost } from '../store/useHost';
import { useHello } from './Intro';
import { useLab } from '../store/useLab';

/** Tells screen reader users about milestones only, not every tenth of a second. */
export function Announcer() {
  const t = useT();
  const phase = useLab((s) => s.phase);
  const firstDrip = useLab((s) => s.telemetry.firstDrip);
  const result = useLab((s) => s.result);

  const lang = useLab((s) => s.lang);
  const { station, drink, built, milkResult } = useOrder();
  const served = built >= DRINKS[drink].build.length;

  const { visit, order, reaction } = useGuest();
  const brew = useBrew();
  const hello = useHello();
  const arriving = useHost((s) => s.stage !== 'in');
  let message = '';
  if (arriving) message = hello;
  else if (brew.active) {
    const step = stepNow(brew);
    if (step) message = `${step.name[lang]}. ${step.why[lang]}`;
    else if (brew.result) message = `${t('servedTitle', { drink: METHODS[brew.method].name[lang] })} ${t('score')} ${brew.result.score}. ${(brew.result.tip ?? METHODS[brew.method].tastes)[lang]}`;
  } else if (station === 'build' || station === 'flavour') {
    if (served && result && reaction) message = `${t('a11yServed', { drink: DRINKS[drink].name[lang], score: scoreDrink(result.score, milkResult?.score ?? null) })} ${guestAt(visit).name[lang]}: ${reaction.line[lang]} ${t('hearts', { n: reaction.hearts })}`;
  } else if (station === 'drink') {
    message = `${guestAt(visit).name[lang]}: ${orderLine(order)[lang]}`;
  } else if (station === 'milk') {
    if (milkResult) message = t('a11yMilk', { tip: t(`milk_${milkResult.tip}`) });
  } else if (phase === 'done' && result) {
    message = t('a11yDone', {
      verdict: t(result.godShot ? 'godShot' : result.verdict),
      time: result.time,
      grams: result.yield,
      score: result.score,
    });
  } else if (phase === 'brewing') {
    message = firstDrip === null ? t('a11yStart') : t('a11yDrip', { time: firstDrip.toFixed(0) });
  }
  return (
    <p role="status" className="sr-only">
      {message}
    </p>
  );
}
