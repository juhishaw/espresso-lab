/** Where the tips go. It opens beside the stage, so you see each thing as you put it on. */
import { useEffect, useState } from 'react';
import { useT } from '../i18n/useT';
import { good, inSlot, SLOTS, type GoodId } from '../model/shop';
import { useGuest } from '../store/useGuest';
import { useLab } from '../store/useLab';
import { useShop } from '../store/useShop';
import { Icon } from './icons';
import { Modal } from './Modal';

export function Shop({ onClose }: { onClose: () => void }) {
  const t = useT();
  const lang = useLab((s) => s.lang);
  const tips = useGuest((s) => s.tips);
  const { owned, using, take } = useShop();
  const [news, setNews] = useState('');
  useEffect(() => {
    useShop.setState({ open: true });
    return () => void useShop.setState({ open: false });
  }, []);

  const pick = (id: GoodId) => {
    const { price, name } = good(id);
    const mine = price === 0 || owned.includes(id);
    if (take(id)) setNews(mine ? '' : t('bought', { item: name[lang] }));
    else setNews(t('needTips', { n: price - tips }));
  };
  return (
    <Modal label={t('shop')} onClose={onClose} className="sheet">
      <div className="sticky top-0 z-10 bg-page px-5 pt-4 pb-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="display text-4xl">{t('shop')}</h2>
          <button className="icon-button" onClick={onClose} aria-label={t('close')}><Icon name="close" /></button>
        </div>
        <div className="mt-1 flex min-h-9 items-center gap-3">
          <p key={tips} className="tag rise steady text-lg"><span className="sr-only">{t('tips', { n: tips })}</span><span aria-hidden="true">₹{tips}</span></p>
          <p role="status" className="text-sm leading-tight text-soft">{news || t('shopLine')}</p>
        </div>
      </div>
      <div className="px-5 pb-6">
        {SLOTS.map((slot) => (
          <div key={slot} role="group" aria-label={t(`slot_${slot}`)} className="mt-4">
            <h3 className="eyebrow mb-1 text-soft">{t(`slot_${slot}`)}</h3>
            {inSlot(slot).map((id) => {
              const { price, name, colour } = good(id);
              const mine = price === 0 || owned.includes(id);
              return (
                <button key={id} className="option flex min-h-12 w-full items-center gap-3 px-1" aria-pressed={using[slot] === id} onClick={() => pick(id)}>
                  <span className="size-5 shrink-0 rounded-full border border-line" style={{ background: colour ?? 'transparent' }} />
                  <span className="flex-1 font-semibold">{name[lang]}</span>
                  <span className="steady text-sm text-soft">{using[slot] === id ? t('inUse') : mine ? t('yours') : `₹${price}`}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </Modal>
  );
}
