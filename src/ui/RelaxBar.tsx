import { useT } from '../i18n/useT';
import { useLab } from '../store/useLab';
import { SOUNDS, toggleSound, useRelax } from '../store/useRelax';

/** What the café sounds like, along the foot of the stage. Only in relax mode. */
export function RelaxBar() {
  const t = useT();
  const { on, sounds } = useRelax();
  const audible = useLab((s) => s.sound);
  if (!on) return null;
  return (
    <div role="group" aria-label={t('relaxSounds')} className="relax-bar">
      {SOUNDS.map((id) => <button key={id} aria-pressed={audible && sounds[id]} onClick={() => toggleSound(id)}>{t(`sound_${id}`)}</button>)}
    </div>
  );
}
