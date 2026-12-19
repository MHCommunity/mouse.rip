import { describe, expect, test } from 'bun:test';

import { optionalNumber, sameEntries, savedEntries, swapCleared } from '@/lib/saved-entries';

interface Entries {
  weapon: string;
  quartz: boolean;
  sand: number | undefined;
  bonuses: string[];
}

const { toSaved, fromSaved } = savedEntries<Entries>();
const entries: Entries = { weapon: 'multi_crystal_laser_weapon', quartz: false, sand: undefined, bonuses: ['codex'] };

describe('saved entries', () => {
  test('a cleared number is saved as null, so it is still cleared after a trip through JSON', () => {
    const saved = toSaved(entries);
    expect(saved).toEqual({ weapon: 'multi_crystal_laser_weapon', quartz: false, sand: null, bonuses: ['codex'] });
    // Left as undefined, JSON would drop the field and the next visit would fill in its default.
    expect(JSON.parse(JSON.stringify(entries))).not.toHaveProperty('sand');
    expect(fromSaved(JSON.parse(JSON.stringify(saved)))).toEqual(entries);
  });

  test('false, zero, and an empty string are entries, not cleared fields', () => {
    expect(swapCleared({ quartz: false, sand: 0, weapon: '' }, null)).toEqual({ quartz: false, sand: 0, weapon: '' });
    expect(swapCleared({ sand: null, weapon: '' }, undefined)).toEqual({ sand: undefined, weapon: '' });
  });

  test('entries are the same when their JSON is, which makes key order count', () => {
    expect(sameEntries(toSaved(entries), toSaved({ ...entries, bonuses: ['codex'] }))).toBe(true);
    expect(sameEntries(toSaved(entries), toSaved({ ...entries, sand: 0 }))).toBe(false);
    expect(sameEntries({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(false);
  });

  test.each([
    [undefined, true],
    [0, true],
    [-4.5, true],
    [null, false],
    ['5', false],
    [Number.NaN, false],
    [Number.POSITIVE_INFINITY, false],
  ])('a number field holding %j: %j', (value, valid) => {
    expect(optionalNumber(value)).toBe(valid);
  });
});
