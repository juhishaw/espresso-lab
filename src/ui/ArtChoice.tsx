import { useT } from '../i18n/useT';
import { GUIDES } from '../latte/guides';
import { useAction } from '../store/director';
import { useOrder } from '../store/useOrder';

/** Pick the pattern the barista will pour. Offered with the drink, and again while building it. */
export function ArtChoice({ small = false }: { small?: boolean }) {
  const t = useT();
  const art = useOrder((s) => s.art);
  // Too late to change your mind once the milk is falling.
  const pouring = useAction((s) => s.action === 'art');
  return (
    <div role="group" aria-label={t('artPattern')}>
      <h3 className="mb-1 font-semibold text-soft">{t('artPattern')}</h3>
      <div className="grid grid-cols-3 gap-1">
        {(['heart', 'tulip', 'rosetta'] as const).map((name) => (
          <button
            key={name}
            className={`option flex items-center justify-center ${small ? 'gap-2 px-1 py-1.5' : 'flex-col py-2'}`}
            aria-pressed={art === name}
            aria-disabled={pouring}
            onClick={() => !pouring && useOrder.setState({ art: name })}
          >
            <svg viewBox="-1.05 -1.05 2.1 2.1" className={small ? 'h-8 shrink-0' : 'h-20'} aria-hidden="true">
              <circle r="1" fill="#a5683a" stroke="var(--ink-soft)" strokeWidth=".04" />
              <path d={GUIDES[name].outline} fill="#f7efe2" fillRule="evenodd" />
            </svg>
            <span className={small ? 'text-[0.9375rem]' : 'mt-1'}>{t(name)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
