import { useT } from '../i18n/useT';
import { useLab } from '../store/useLab';
import { FlowGraph } from './FlowGraph';

/** Live timer, yield, ratio and flow. Updates ten times a second. */
export function Telemetry() {
  const t = useT();
  const phase = useLab((s) => s.phase);
  const shot = useLab((s) => s.telemetry);
  // While idle, preview the ratio against the current dose.
  const dose = useLab((s) => s.result?.recipe.dose ?? s.recipe.dose);

  const status =
    phase === 'idle' || phase === 'done' ? 'statusIdle' : shot.phase === 'wetting' ? 'statusWetting' : 'statusFlowing';

  return (
    <section aria-label={t(status)} className="border-t border-edge pt-3">
      <p className="mb-2 text-soft">{t(status)}</p>
      <dl className="grid grid-cols-[1.15fr_1.15fr_1fr] items-end">
        <Reading label={t('time')} value={shot.time.toFixed(1)} unit="s" />
        <Reading label={t('yield')} value={shot.yield.toFixed(1)} unit="g" />
        <Reading label={t('ratio')} value={`1:${(shot.yield / dose).toFixed(1)}`} />
      </dl>
      <FlowGraph />
    </section>
  );
}

function Reading({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div>
      <dt className="text-sm text-soft">{label}</dt>
      <dd className="steady text-3xl leading-tight font-semibold">
        {value}
        {unit && <span className="ml-0.5 text-base font-normal text-soft">{unit}</span>}
      </dd>
    </div>
  );
}
