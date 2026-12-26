import { describe, expect, test } from 'bun:test';
import fs from 'node:fs';
import path from 'node:path';

import { wholeNumber } from '@/lib/parse-whole-number';
import * as withHook from '@/lib/whole-number';

describe('wholeNumber', () => {
  test.each([
    ['', ''],
    ['0', '0'],
    ['007', '007'],
    ['20741', '20741'],
    ['20,741', '20741'],
    ['1,000,000', '1000000'],
    [' 1 000 ', '1000'],
    // Some locales group thousands with a narrow no-break space.
    ['1\u202f000', '1000'],
  ])('reads %j as the digits %j', (typed, digits) => {
    expect(wholeNumber(typed)).toBe(digits);
  });

  test.each([
    '12.5',
    '-3',
    '1e3',
    '85%',
    '7.5m',
    'abc',
    '.',
    '1,000.50',
    '12,5',
    '1,23,4',
    ',123',
    '123,',
    '12 5',
    '1\n200',
    '1,000 000',
  ])('refuses %j without changing it into another number', (typed) => {
    expect(wholeNumber(typed)).toBeUndefined();
  });
});

describe('the parser by itself', () => {
  test('has no React in it, so server code can import it', () => {
    const source = fs.readFileSync(path.join(import.meta.dir, '../src/lib/parse-whole-number.ts'), 'utf8');
    expect(source).not.toMatch(/^import /m);
  });

  test('is the same one the form hook’s module exports', () => {
    expect(withHook.wholeNumber).toBe(wholeNumber);
    expect(withHook.WHOLE_NUMBERS_ONLY).toBe('Whole numbers only.');
  });
});
