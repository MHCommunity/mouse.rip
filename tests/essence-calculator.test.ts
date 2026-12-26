import { expect, test } from 'bun:test';

import { craftEssences } from '@/app/essence-calculator/calc';
import { parseAmounts, pastedAmounts } from '@/app/essence-calculator/entries';

test('crafting carries through each tier and spends a prism for every craft', () => {
  const base = [11, 2, 2, 0, 0, 0, 0, 5, 8];
  expect(craftEssences(base)).toEqual({
    finalCounts: [2, 2, 0, 1, 0, 0, 0, 2, 9],
    craftableFromLower: [0, 3, 1, 1, 0, 0, 0, 0, 1],
    prisms: 6,
  });
  expect(base[0]).toBe(11);
});

test('pasted amounts accept grouped quantities and distinguish zero from missing stock', () => {
  expect(pastedAmounts('0 Aleth Essence\n1,200 Ber Essence\n3\u202f400 Cynd Essence\n1 234 567 Icuri Essence')).toEqual(
    ['0', '1200', '3400', undefined, undefined, undefined, undefined, undefined, '1234567'],
  );
  expect(pastedAmounts('5 Ber Essence 123 Aleth Essence')?.slice(0, 2)).toEqual(['123', '5']);
  expect(pastedAmounts('300')).toBeUndefined();
});

test.each(['-7', '-1 234', '12.5', '12,5', '2e3', '1234567890123456'])('refuses a list containing %s', (value) => {
  expect(pastedAmounts('30 Ber Essence\n' + value + ' Aleth Essence')).toBeNull();
});

test('saved and linked inventories have the same limit as typed amounts', () => {
  const amounts = ['9'.repeat(15), '', '', '', '', '', '', '', '0'];
  expect(parseAmounts(amounts)).toEqual(amounts);
  expect(parseAmounts(amounts.with(0, '9'.repeat(16)))).toBeUndefined();
  expect(parseAmounts(amounts.slice(1))).toBeUndefined();
});

test('conflicting, incomplete and malformed repeated counts reject the whole paste', () => {
  for (const second of ['17', '-5', '12. 5', '12, 500', '1.5']) {
    expect(pastedAmounts('100 Aleth Essence\n' + second + ' Aleth Essence\n2 Ber Essence')).toBeNull();
  }
  expect(pastedAmounts('12. 5 Aleth Essence\n5 Ber Essence')).toBeNull();
  expect(pastedAmounts('1,500 Aleth Essence\n1500 Aleth Essence\n5 Ber Essence')?.slice(0, 2)).toEqual(['1500', '5']);
});
