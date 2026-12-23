/** Decide what the guest at the counter asks for, or let them surprise you. */
import { useState } from 'react';
import { useT } from '../i18n/useT';
import { makeOrder, possibleWishes, wishNote, type Order, type Wish } from '../model/customers';
import { DRINK_IDS, DRINKS, type DrinkId } from '../model/drinks';
import { guestAt, useGuest } from '../store/useGuest';
import { useLab } from '../store/useLab';
import { Icon } from './icons';
import { Modal } from './Modal';

const same = (a: Wish, b: Wish) => wishNote(a).en === wishNote(b).en;

export function OrderPicker({ onClose }: { onClose: () => void }) {
  const t = useT();
  const lang = useLab((s) => s.lang);
  const { visit, order, ask } = useGuest();
  const [draft, setDraft] = useState<Order>(order);
  const name = guestAt(visit).name[lang];

  const setDrink = (drink: DrinkId) => setDraft({ drink, wishes: [possibleWishes(drink)[0]!] });
  /** One wish of each kind, two at most, and never none: a guest always wants something. */
  const toggle = (wish: Wish) =>
    setDraft(({ drink, wishes }) => {
      if (wishes.some((w) => same(w, wish))) return { drink, wishes: wishes.length > 1 ? wishes.filter((w) => !same(w, wish)) : wishes };
      return { drink, wishes: [...wishes.filter((w) => w.kind !== wish.kind).slice(-1), wish] };
    });
  const send = (next: Order) => { ask(next); onClose(); };

  return (
    <Modal label={t('changeOrder')} onClose={onClose} className="max-h-[min(44rem,calc(100dvh-1.5rem))] w-[min(32rem,calc(100vw-1.5rem))] rounded-md border border-edge bg-page p-0">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-page px-5 pt-4 pb-2">
        <h2 className="font-display text-2xl leading-tight">{t('askFor', { name })}</h2>
        <button className="icon-button shrink-0" onClick={onClose} aria-label={t('close')}><Icon name="close" /></button>
      </div>
      <div className="space-y-4 px-5 pb-3">
        <div role="group" aria-label={t('station_drink')} className="grid grid-cols-2 gap-1 sm:grid-cols-3">
          {DRINK_IDS.map((id) => <button key={id} className="option min-h-10 px-3 py-1.5 leading-tight" aria-pressed={draft.drink === id} onClick={() => setDrink(id)}>{DRINKS[id].name[lang]}</button>)}
        </div>
        <div>
          <h3 className="mb-1 font-semibold text-soft">{t('wishes')}</h3>
          <div role="group" aria-label={t('wishes')} className="flex flex-wrap gap-1.5">
            {possibleWishes(draft.drink).map((w) => <button key={wishNote(w).en} className="option min-h-10 border-line! px-3 aria-pressed:border-accent!" aria-pressed={draft.wishes.some((x) => same(x, w))} onClick={() => toggle(w)}>{wishNote(w)[lang]}</button>)}
          </div>
        </div>
      </div>
      <div className="sticky bottom-0 flex gap-2 bg-page px-5 pt-2 pb-4">
        <button className="button-quiet flex-1 px-3!" onClick={() => send(makeOrder(Math.random, order.drink))}>{t('surprise')}</button>
        <button className="button-primary flex-1 px-3!" onClick={() => send(draft)}>{t('orderThis')}</button>
      </div>
    </Modal>
  );
}
