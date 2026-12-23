import { useState } from 'react';
import { useT } from '../i18n/useT';
import { BEANS } from '../model/beans';
import { useOrder } from '../store/useOrder';
import { useLab } from '../store/useLab';
import { Icon } from './icons';
import { Modal } from './Modal';

export function Leaderboard({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { leaderboard, phase, lang, setRecipe, clearLeaderboard } = useLab();
  const [confirming, setConfirming] = useState(false);
  const busy = phase === 'brewing' || phase === 'draining';

  return (
    <Modal label={t('bestShots')} onClose={onClose} className="w-[min(34rem,calc(100vw-1.5rem))] rounded-md border border-edge bg-page p-0">
      <div className="p-5 sm:p-7">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-3xl">{t('bestShots')}</h2>
          <button className="icon-button" onClick={onClose} aria-label={t('close')}>
            <Icon name="close" />
          </button>
        </div>
        {leaderboard.length === 0 ? (
          <p className="py-6 text-lg text-soft">{t('noShots')}</p>
        ) : (
          <>
            <ol>
              {leaderboard.map((shot) => (
                <li key={shot.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-edge py-3">
                  <span className="steady w-12 font-display text-3xl">
                    <span className="sr-only">{t('score')} </span>
                    {shot.score}
                  </span>
                  <span className="min-w-44 flex-1 leading-snug">
                    <span className="block font-semibold">
                      {shot.godShot ? t('godShot') : t(shot.verdict)}
                      <span className="steady font-normal text-soft">
                        {' '}
                        {shot.time.toFixed(1)} s, {shot.yield.toFixed(1)} g
                      </span>
                    </span>
                    <span className="block text-sm text-soft">
                      {BEANS[shot.recipe.bean].name[lang]},                       {t('handRecipe', { grind: shot.recipe.grind, dose: shot.recipe.dose, temperature: shot.recipe.temperature, pressure: shot.recipe.pressure })}
                      {shot.recipe.preInfusion && `, ${t('withPreInfusion')}`}
                    </span>
                  </span>
                  <button
                    className="button-quiet"
                    disabled={busy}
                    onClick={() => {
                      setRecipe(shot.recipe);
                      useLab.getState().dropShot();
                      useOrder.getState().resetDrink();
                      useOrder.getState().setPrepped(false);
                      useOrder.getState().goTo('espresso');
                      onClose();
                    }}
                  >
                    {t('useRecipe')}
                  </button>
                </li>
              ))}
            </ol>
            <button
              className="button-quiet mt-3"
              onBlur={() => setConfirming(false)}
              onClick={() => (confirming ? clearLeaderboard() : setConfirming(true))}
            >
              {t(confirming ? 'clearConfirm' : 'clearShots')}
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}
