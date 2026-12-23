/**
 * Flow rate over time, drawn as plain SVG. The band marks the 25–30 s target and the
 * dashed line is the previous shot, so you can see what your last change did.
 */
import { useState, type PointerEvent } from 'react';
import { useT } from '../i18n/useT';
import { TARGET } from '../model/scoring';
import { useLab, type FlowPoint } from '../store/useLab';

const W = 296;
const H = 118;
const PLOT = { left: 18, right: W - 4, top: 18, bottom: H - 18 };

export function FlowGraph() {
  const t = useT();
  const { history, previousHistory, telemetry } = useLab();
  const [hover, setHover] = useState<FlowPoint | null>(null);

  const all = [...history, ...previousHistory];
  const maxTime = Math.max(40, Math.ceil(Math.max(0, ...all.map((p) => p.time)) / 10) * 10);
  const peak = Math.max(0, ...history.map((p) => p.flow));
  const maxFlow = Math.max(4, Math.ceil(Math.max(0, ...all.map((p) => p.flow)) / 2) * 2);

  const x = (time: number) => PLOT.left + (time / maxTime) * (PLOT.right - PLOT.left);
  const y = (flow: number) => PLOT.bottom - (flow / maxFlow) * (PLOT.bottom - PLOT.top);
  const line = (points: FlowPoint[]) => points.map((p, i) => `${i ? 'L' : 'M'}${x(p.time).toFixed(1)} ${y(p.flow).toFixed(1)}`).join('');

  const inspect = (e: PointerEvent<SVGSVGElement>) => {
    if (!history.length) return;
    const box = e.currentTarget.getBoundingClientRect();
    const time = ((((e.clientX - box.left) / box.width) * W - PLOT.left) / (PLOT.right - PLOT.left)) * maxTime;
    setHover(history.reduce((best, p) => (Math.abs(p.time - time) < Math.abs(best.time - time) ? p : best)));
  };

  const label = history.length
    ? t('flowGraphLabel', { time: telemetry.time.toFixed(1), grams: telemetry.yield.toFixed(1), peak: peak.toFixed(1) })
    : t('flowGraphEmpty');
  const last = history.at(-1);
  const marked = hover ?? last;
  const ticks = Array.from({ length: maxTime / 10 + 1 }, (_, i) => i * 10);

  return (
    <figure className="mt-3">
      <figcaption className="flex justify-between text-sm">
        <span className="text-soft">{t('flowGraph')}</span>
        <span className="steady font-semibold">
          {hover && `${hover.time.toFixed(1)} s: `}
          {t('flowNow', { flow: (marked?.flow ?? 0).toFixed(1) })}
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="mt-1 w-full touch-pan-y" onPointerMove={inspect} onPointerLeave={() => setHover(null)}>
        <rect x={x(TARGET.time.min)} width={x(TARGET.time.max) - x(TARGET.time.min)} y={PLOT.top} height={PLOT.bottom - PLOT.top} fill="var(--accent)" opacity="0.2" />
        <text x={(x(TARGET.time.min) + x(TARGET.time.max)) / 2} y={12} textAnchor="middle" className="fill-soft text-[12px]">
          {t('targetWindow')}
        </text>
        {[maxFlow / 2, maxFlow].map((flow) => (
          <g key={flow}>
            <line x1={PLOT.left} x2={PLOT.right} y1={y(flow)} y2={y(flow)} stroke="var(--line)" opacity="0.3" />
            <text x={PLOT.left - 5} y={y(flow) + 4} textAnchor="end" className="fill-soft text-[12px]">{flow}</text>
          </g>
        ))}
        <line x1={PLOT.left} x2={PLOT.right} y1={PLOT.bottom} y2={PLOT.bottom} stroke="var(--line)" />
        {ticks.map((time) => (
          <text key={time} x={x(time)} y={H - 3} textAnchor={time === maxTime ? 'end' : 'middle'} className="fill-soft text-[12px]">{time}</text>
        ))}
        {previousHistory.length > 1 && (
          <path d={line(previousHistory)} fill="none" stroke="var(--ink-soft)" strokeWidth="1.5" strokeDasharray="3 4" />
        )}
        {history.length > 1 && last && (
          <>
            <path d={`${line(history)}L${x(last.time)} ${PLOT.bottom}L${x(history[0]!.time)} ${PLOT.bottom}Z`} fill="var(--accent)" opacity="0.14" />
            <path d={line(history)} fill="none" stroke="var(--accent)" strokeWidth="2.200" strokeLinejoin="round" />
          </>
        )}
        {hover && <line x1={x(hover.time)} x2={x(hover.time)} y1={PLOT.top} y2={PLOT.bottom} stroke="var(--ink-soft)" />}
        {marked && <circle cx={x(marked.time)} cy={y(marked.flow)} r="4" fill="var(--accent)" stroke="var(--page)" strokeWidth="2" />}
      </svg>
      {previousHistory.length > 1 && (
        <p className="flex items-center gap-2 text-sm text-soft">
          <svg width="22" height="4" aria-hidden="true"><line x2="22" y1="2" y2="2" stroke="currentColor" strokeWidth="1.500" strokeDasharray="3 4" /></svg>
          {t('lastShot')}
        </p>
      )}
    </figure>
  );
}
