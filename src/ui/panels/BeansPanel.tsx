import { useT } from '../../i18n/useT';
import { BEAN_IDS, BEANS, type Bean } from '../../model/beans';
import { useLab } from '../../store/useLab';
import { chooseBean } from '../../store/workflow';
import { Fact, Meter, Ticks } from '../parts';

export function BeansPanel() {
  const t = useT();
  const lang = useLab((s) => s.lang);
  const chosen = useLab((s) => s.recipe.bean);
  return (
    <ul className="-mx-2 space-y-1">
      {BEAN_IDS.map((id) => {
        const bean = BEANS[id];
        const open = id === chosen;
        return (
          <li key={id}>
            <button className="option flex w-full items-center gap-3 px-2 py-2" aria-pressed={open} onClick={() => chooseBean(id)}>
              <BeanMark colour={bean.colour} />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block font-semibold">{bean.name[lang]}</span>
                <span className="block text-sm text-soft">{bean.region[lang]}</span>
              </span>
              <span className="flex flex-col items-end gap-1 text-sm">
                {bean.roastName[lang]}
                <Ticks value={bean.roast} />
              </span>
            </button>
            {open && (
              <div className="px-2 pt-2 pb-3">
                <p className="leading-snug">{bean.about[lang]}</p>
                <BeanFacts bean={bean} />
              </div>
            )}
          </li>
        );
      })}
      <li className="sr-only">{t('roastLevel', { name: BEANS[chosen].roastName[lang], n: BEANS[chosen].roast })}</li>
    </ul>
  );
}

export function BeanFacts({ bean }: { bean: Bean }) {
  const t = useT();
  const lang = useLab((s) => s.lang);
  return (
    <dl className="mt-3 space-y-1">
      <Fact label={t('tastesOf')}>{bean.flavours.map((f) => f[lang]).join(', ')}</Fact>
      <Fact label={t('process')}>{bean.process[lang]}</Fact>
      <Fact label={t('altitude')}>{bean.altitude}</Fact>
      <Meter label={t('acidity')} value={bean.acidity} />
      <Meter label={t('body')} value={bean.body} />
      <Meter label={t('sweetness')} value={bean.sweetness} />
    </dl>
  );
}

export function BeanMark({ colour }: { colour: string }) {
  return (
    <svg width="26" height="30" viewBox="0 0 26 30" aria-hidden="true" className="shrink-0">
      <g transform="rotate(18 13 15)">
        <ellipse cx="13" cy="15" rx="9" ry="12.500" fill={colour} stroke="var(--line)" />
        <path d="M13 3.500c-4 6 4 9 0 23" fill="none" stroke="#120a06" strokeOpacity="0.6" strokeWidth="1.600" />
      </g>
    </svg>
  );
}
