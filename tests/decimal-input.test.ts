import { expect, test } from 'bun:test';

import { decimalInput, validDecimal, validRate } from '@/lib/decimal-input';

test.each([
  ['percent', '42.5%', '42.5'],
  ['percent', '42,5 %', '42.5'],
  ['average', ',5', '.5'],
  ['average', '1.', '1.'],
  ['wisdom', '1,234.5', '1234.5'],
  ['wisdom', '7,500,000', '7500000'],
  ['wisdom', '42,5', '42.5'],
] as const)('reads %s input %s as %s', (kind, typed, expected) => {
  const value = decimalInput(typed, kind);
  expect(value).toBe(expected);
  expect(validDecimal(value)).toBe(true);
});

test.each(['-3', '4.2.5', '1e3', '1%2', '50%%', '7.5m', '1,2,3', '12 5', '.', '0x10', '9'.repeat(400)])(
  'does not calculate with malformed input %s',
  (typed) => {
    for (const kind of ['percent', 'average', 'wisdom'] as const) {
      expect(validDecimal(decimalInput(typed, kind))).toBe(false);
    }
  },
);

test('a blank rate uses the default and zero is a real percentage', () => {
  expect(validRate('')).toBe(true);
  expect(validRate('0')).toBe(true);
  expect(validRate('100')).toBe(true);
  expect(validRate('100.1')).toBe(false);
  expect(validRate(undefined)).toBe(false);
});
