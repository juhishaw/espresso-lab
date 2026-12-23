/** The little barista's running commentary: one short line per moment, taken from what is really going on. */
import type { StringKey } from '../i18n/strings';
import { useT } from '../i18n/useT';
import { BEANS } from '../model/beans';
import { channelling } from '../model/extraction';
import { TARGET } from '../model/scoring';
import { bubble } from '../scene/guestSpot';
import { useAction } from '../store/director';
import { frothMode } from '../store/milkRunner';
import { stepNow, useBrew } from '../store/useBrew';
import { isServed, useGuest } from '../store/useGuest';
import { useHost } from '../store/useHost';
import { useLab } from '../store/useLab';
import { useRelax } from '../store/useRelax';
import { useShop } from '../store/useShop';
import { useOrder } from '../store/useOrder';

export function useQuip(): StringKey | null {
  const host = useHost();
  const brew = useBrew();
  const order = useOrder();
  const action = useAction((s) => s.action);
  const reaction = useGuest((s) => s.reaction);
  const talk = useGuest((s) => s.talk);
  const relaxed = useRelax((s) => s.on);
  const shopping = useShop((s) => s.open);
  const { recipe, phase, telemetry, result } = useLab();

  if (host.stage === 'name') return 'q_hello';
  if (host.stage === 'choose') return 'q_choose';
  if (shopping && order.station === 'drink' && !brew.active) return 'q_shop';
  if (brew.active) {
    const step = stepNow(brew);
    if (!step) return brew.result ? (relaxed ? 'q_enjoy' : brew.result.score >= 75 || host.chill ? 'q_cupGood' : 'q_cupBad') : 'q_brewer';
    if (!brew.busy) return null;
    if (step.act === 'grind') return 'q_crank';
    if (step.act === 'spice') return 'q_spice';
    if (step.act === 'press') return 'q_press';
    if (step.act === 'heat' || step.act === 'wait') return 'q_wait';
    if (step.act === 'serve') return 'q_pour';
    return null;
  }
  switch (action) {
    case 'beans': return 'q_beansIn';
    case 'grind': return recipe.grind < BEANS[recipe.bean].start.grind - 45 ? 'q_tooFine' : 'q_crank';
    case 'tamp': return channelling(recipe) > 0.3 ? 'q_uneven' : 'q_tamp';
    case 'lock': return 'q_lock';
    case 'art': return 'q_art';
    case 'shake': return 'q_shake';
    case 'pump': return 'q_pump';
    case 'serve': return 'q_serve';
    default:
  }
  if (isServed(order)) return reaction ? (relaxed ? 'q_enjoy' : result?.godShot ? 'q_bow' : reaction.hearts >= 4 ? 'q_happy' : 'q_shrug') : null;
  if (order.frothing) {
    if (frothMode() === 'cold') return 'q_whisk';
    const { temperature } = order.milkState;
    return temperature > 67 ? 'q_burnt' : temperature >= 57 ? 'q_stop' : 'q_steam';
  }
  switch (order.station) {
    case 'drink': return talk === 2 ? 'q_order' : null;
    case 'beans': return 'q_beans';
    case 'espresso':
      if (phase === 'idle') return order.prepped ? 'q_ready' : 'q_dial';
      if (phase === 'done' && result) return relaxed ? 'q_enjoy' : result.godShot ? 'q_god' : result.verdict === 'under' ? 'q_sour' : result.verdict === 'over' ? 'q_bitter' : 'q_fine';
      if (channelling(recipe) > 0.3) return 'q_channel';
      if (telemetry.extraction * 100 > TARGET.extraction.max) return 'q_over';
      return telemetry.extraction * 100 >= TARGET.extraction.min ? 'q_sweet' : 'q_drip';
    case 'milk':
      if (order.milkResult) return order.milkResult.tip === 'scalded' ? 'q_burnt' : order.milkResult.score >= 75 ? 'q_silk' : 'q_meh';
      return 'q_milk';
    case 'flavour': return 'q_syrup';
    case 'build': return action === 'idle' ? 'q_build' : 'q_pour';
  }
}

export function Quip() {
  const t = useT();
  const key = useQuip();
  // Screen readers get the facts from the Announcer. This is a joke on top of them.
  return key && <p ref={(el) => void (bubble.el = el)} aria-hidden="true" className="bubble"><span key={key}>{t(key)}</span></p>;
}
