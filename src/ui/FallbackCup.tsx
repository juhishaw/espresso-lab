import { useT } from '../i18n/useT';
import { cremaColour, streamColour, toCss } from '../model/coffeeColour';
import { DRINKS } from '../model/drinks';
import { METHODS } from '../model/brew';
import { useBrew } from '../store/useBrew';
import { useOrder } from '../store/useOrder';
import { DrinkGlyph } from './DrinkGlyph';
import { useLayers } from './panels/BuildPanel';
import { useLab } from '../store/useLab';

/** Weak-device view: the same shot as a flat drawing, driven by the same model. */
export function FallbackCup({ onRetry }: { onRetry: () => void }) {
  const t = useT();
  const shot = useLab((s) => s.telemetry);
  const level = shot.yield * 1.5;
  const crema = 13 * (1 - Math.exp(-shot.yield / 11));
  const surface = 176 - level - crema;

  const layers = useLayers();
  const { station, drink, built } = useOrder();
  const showDrink = station === 'flavour' || station === 'build';

  const brew = useBrew();
  const share = brew.active ? Math.max(0, brew.step) / METHODS[brew.method].steps.length : null;
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-16 pt-36 pb-80 lg:gap-6 lg:pb-64">
      {share !== null ? (
        <svg viewBox="0 0 160 200" role="img" aria-label={t('sceneLabel')} className="min-h-0 w-full max-w-72 flex-1">
          <rect x="47" y={176 - share * 112} width="66" height={share * 112} fill="#5a2c14" />
          <path d="M46 50v118a8 8 0 0 0 8 8h52a8 8 0 0 0 8-8V50M114 80h8a14 14 0 0 1 0 50h-8" fill="none" stroke="var(--ink-soft)" strokeWidth="3" strokeLinecap="round" />
        </svg>
      ) : showDrink ? (
        <DrinkGlyph drink={DRINKS[drink]} layers={layers} iced={built > 0 && DRINKS[drink].build.includes('ice')} className="min-h-0 w-full max-w-72 flex-1" />
      ) : (
      <svg viewBox="0 0 160 200" role="img" aria-label={t('sceneLabel')} className="min-h-0 w-full max-w-72 flex-1 ">
        <path d="M38 14h84v14a10 10 0 0 1-10 10H48a10 10 0 0 1-10-10z" fill="var(--accent)" />
        <path d="M118 18h38v8h-38z" fill="var(--line)" />
        {shot.flow > 0.05 && (
          <path d={`M64 38Q79 44 ${80 - shot.flow} 62V${surface}h${shot.flow * 2}V62Q81 44 96 38Z`} fill={toCss(streamColour(shot))} />
        )}
        <clipPath id="cup"><path d="M46 78h68v90a8 8 0 0 1-8 8H54a8 8 0 0 1-8-8z" /></clipPath>
        <g clipPath="url(#cup)">
          <rect x="46" y={surface} width="68" height={crema} fill={toCss(cremaColour(shot))} />
          <rect x="46" y={176 - level} width="68" height={level} fill="#33150a" />
        </g>
        <path d="M46 78v90a8 8 0 0 0 8 8h52a8 8 0 0 0 8-8V78M114 98h8a12 12 0 0 1 0 36h-8" fill="none" stroke="var(--ink-soft)" strokeWidth="3" strokeLinecap="round" />
        <rect x="30" y="182" width="100" height="10" rx="3" fill="var(--line)" />
      </svg>
      )}
      <div className="max-w-md text-center leading-snug">
        <p className="font-semibold">{t('fallbackTitle')}</p>
        <p className="text-soft max-sm:sr-only">{t('fallbackBody')}</p>
        <button className="button-quiet mt-2" onClick={onRetry}>{t('tryAnyway')}</button>
      </div>
    </div>
  );
}
