/** What the guest says, and a small ticket so you can remember it while you work. */
import { useT } from '../i18n/useT';
import { orderLine, wishNote } from '../model/customers';
import { DRINKS } from '../model/drinks';
import { bubble } from '../scene/guestSpot';
import { guestAt, isServed, useGuest } from '../store/useGuest';
import { useLab } from '../store/useLab';
import { useOrder } from '../store/useOrder';

export function Guest() {
  const t = useT();
  const lang = useLab((s) => s.lang);
  const { visit, order, reaction } = useGuest();
  const { station, drink, built, closeUp } = useOrder();
  const served = isServed({ station, drink, built });
  const name = guestAt(visit).name[lang];
  const says = station === 'drink' ? orderLine(order)[lang] : served && !closeUp ? reaction?.line[lang] : undefined;

  if (says)
    return (
      <div ref={(el) => void (bubble.el = el)} className="bubble" style={{ transform: 'translate(12px, 72px)' }}>
        <p className="text-sm font-semibold text-soft">{name}</p>
        <p className="text-lg leading-snug">{says}</p>
      </div>
    );
  if (served) return null;
  return (
    <div className="ticket glass absolute top-16 left-3 z-10 max-w-[calc(100%-1.5rem)] px-3 py-1.5 leading-snug sm:left-5 lg:left-6" role="note" aria-label={t('ticket', { name })}>
      <p><strong className="font-semibold">{DRINKS[order.drink].name[lang]}</strong> <span className="text-soft">{t('forGuest', { name })}</span></p>
      <p className="text-soft">{order.wishes.map((w) => wishNote(w)[lang]).join(', ')}</p>
    </div>
  );
}
