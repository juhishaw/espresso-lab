/** Small pieces shared by the station panels. */
import { useId, type ReactNode } from 'react';
import { useT } from '../i18n/useT';

export function Switch({ label, hint, on, onChange }: { label: string; hint: string; on: boolean; onChange: (on: boolean) => void }) {
  const id = useId();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-labelledby={`${id}-label`}
      aria-describedby={`${id}-hint`}
      onClick={() => onChange(!on)}
      className="flex min-h-11 w-full items-center justify-between gap-4 py-2 text-left"
    >
      <span className="leading-snug">
        <span id={`${id}-label`} className="block font-semibold">{label}</span>
        <span id={`${id}-hint`} className="block text-sm text-soft">{hint}</span>
      </span>
      <span className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors ${on ? 'border-accent bg-accent' : 'border-line'}`}>
        <span className={`absolute top-[3px] size-4 rounded-full transition-[left] ${on ? 'left-[23px] bg-accent-ink' : 'left-[3px] bg-line'}`} />
      </span>
    </button>
  );
}

/** Label, five ticks, and the value in words for screen readers. */
export function Meter({ label, value }: { label: string; value: number }) {
  const t = useT();
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-soft">{label}</dt>
      <dd>
        <span className="sr-only">{t('outOfFive', { n: value })}</span>
        <Ticks value={value} />
      </dd>
    </div>
  );
}

export function Ticks({ value }: { value: number }) {
  return (
    <span className="flex gap-1" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={`h-1.5 w-4 ${n <= value ? 'bg-accent' : 'border border-line'}`} />
      ))}
    </span>
  );
}

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="shrink-0 text-soft">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}
