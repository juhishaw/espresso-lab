import { useCallback } from 'react';
import { useLab } from '../store/useLab';
import { format, STRINGS, type StringKey } from './strings';

/** `const t = useT(); t('flowNow', { flow: 1.8 })` */
export function useT() {
  const lang = useLab((s) => s.lang);
  return useCallback(
    (key: StringKey, values?: Record<string, string | number>) => format(STRINGS[lang][key], values),
    [lang],
  );
}
