import { expect, it } from 'vitest';
import { cleanName, NAME_LENGTH } from './useHost';

it('tidies names, in any script, and shrugs off bad saved data', () => {
  expect(cleanName('  Asha   Rao ')).toBe('Asha Rao');
  expect(cleanName('आशा')).toBe('आशा');
  expect(cleanName('x'.repeat(90))).toHaveLength(NAME_LENGTH);
  for (const bad of [undefined, null, 7, {}, '   ']) expect(cleanName(bad)).toBe('');
});
