/** What the guest says, set like a pull quote, and a one-line reminder of it while you work. */
import { useEffect } from 'react';
import { useT } from '../i18n/useT';
import { orderLine, welcome, wishNote } from '../model/customers';
import { DRINKS } from '../model/drinks';
import { guest } from '../scene/guestSpot';
import { guestAt, useGuest } from '../store/useGuest';
import { useLab } from '../store/useLab';

/** They say hello, the barista answers, then they order. */
export function OrderQuote() {
  const t = useT();
  const lang = useLab((s) => s.lang);
  const { visit, order, talk } = useGuest();
  const person = guestAt(visit);
  useEffect(() => {
    if (talk === 2) return;
    // Wait until they have walked up. Without 3D there is nobody to wait for.
    let heard = 0;
    const id = setInterval(() => {
      if (guest.here || !document.querySelector('canvas')) heard += 0.1;
      if (heard >= 2.2) useGuest.setState({ talk: talk === 0 ? 1 : 2 });
    }, 100);
    return () => clearInterval(id);
  }, [talk, visit]);

  const says = talk === 0 ? person.hello : talk === 1 ? welcome(person.name, new Date().getHours()) : orderLine(order);
  return (
    // Tall enough for the longest line, so the menu below does not jump.
    <figure key={`${visit}-${talk}`} className="rise min-h-[5.5rem] lg:min-h-[8.5rem]">
      <blockquote className="quote">“{says[lang]}”</blockquote>
      <figcaption className="eyebrow mt-2 text-soft">{talk === 1 ? t('barista') : person.name[lang]}</figcaption>
    </figure>
  );
}

export function Ticket() {
  const t = useT();
  const lang = useLab((s) => s.lang);
  const { visit, order } = useGuest();
  const name = guestAt(visit).name[lang];
  return (
    <p role="note" aria-label={t('ticket', { name })} className="text-sm leading-snug text-soft">
      <strong className="font-semibold text-ink">{DRINKS[order.drink].name[lang]}</strong> {t('forGuest', { name })}: {order.wishes.map((w) => wishNote(w)[lang]).join(', ')}
    </p>
  );
}
