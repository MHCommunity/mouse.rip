import { test, expect } from 'bun:test';
import { availabilityIndex } from '../scripts/item-availability.js';
import { indexConvertibles } from '../scripts/update-data.js';
import { coverage } from '../scripts/coverage.js';
import { archiveSightings, pastBaitHunts, pastSources } from '@/lib/past-sources';
import { availabilityFromUrl, itemAvailability } from '@/lib/item-availability';
import aliases from '@/data/chest-aliases.json';
import history from '@/data/past-sources.json';
import items from '@/data/generated/game-items.json';
import mice from '@/data/generated/mice.json';
import locations from '@/data/generated/environments.json';
import shops from '@/data/generated/shops.json';
import maps from '@/data/generated/map-relations.json';
import availability from '@/data/generated/item-availability.json';

const byType = new Map(items.map((i) => [i.type, i]));
const mouseNames = new Map(mice.map((m) => [m.type, m.name]));
test('only a verified chest alias can add an ID and a single opening can only be counted once', () => {
  const chest = aliases.find((a) => a.id === 2234)!;
  const canonical = { id: chest.id, name: chest.name, classification: 'convertible' };
  const aliasRow = { convertible: chest.mhct, single_opens: 4, times_with_any: 1 };
  const exactRow = { ...aliasRow, convertible: chest.name, times_with_any: 3 };
  const reverse = (rows: (typeof aliasRow)[]) => [{ name: 'Gold', mhct_id: 431, convertibles: rows }];
  expect(indexConvertibles([{ ...canonical, id: 123 }], reverse([aliasRow])).contents).toEqual({});
  expect(indexConvertibles([{ ...canonical, name: 'Different edition' }], reverse([aliasRow])).contents).toEqual({});
  for (const rows of [
    [aliasRow, exactRow],
    [exactRow, aliasRow],
  ]) {
    const result = indexConvertibles([canonical], reverse(rows));
    expect(result.contents).toMatchObject({ 2234: [{ id: 431, chance: '75.00' }] });
    expect(result.foundIn).toEqual({ 431: [{ id: 2234, name: canonical.name }] });
  }
  const batch = indexConvertibles([canonical], reverse([{ ...aliasRow, single_opens: 0 }]));
  expect(batch.contents).toEqual({});
  expect(batch.foundIn).toEqual({ 431: [{ id: 2234, name: canonical.name }] });
});
test('historical chest rewards refer back to the right edition', () => {
  const contents = require('@/data/generated/convertible-contents.json') as Record<number, { id: number }[]>;
  const found = require('@/data/generated/item-found-in.json') as Record<number, { id?: number; name: string }[]>;
  expect(new Set(aliases.map((a) => a.mhct)).size).toBe(aliases.length);
  for (const { id, name } of aliases) {
    expect(items.find((i) => i.id === id)).toMatchObject({ name, classification: 'convertible' });
    expect(contents[id]?.length).toBeGreaterThan(0);
    for (const reward of contents[id]) expect(found[reward.id].filter((x) => x.id === id)).toEqual([{ id, name }]);
  }
});
test('all new sources use catalog keys and recorded samples never inflate the estimator', () => {
  expect(history.flatMap((g) => g.items)).toHaveLength(pastSources.size);
  for (const [type, record] of pastSources) {
    expect(byType.has(type)).toBe(true);
    if (record.source) expect(new URL(record.source).protocol).toBe('https:');
  }
  for (const [type, record] of archiveSightings) {
    expect(byType.has(type)).toBe(true);
    expect(mouseNames.get(record.mouse)).toBe(record.name);
  }
  for (const [key, sample] of pastBaitHunts) {
    expect(byType.get(key)?.classification).toBe('bait');
    expect(sample.hunts).toBeGreaterThanOrEqual(50);
    expect(sample.hunts).toBeGreaterThanOrEqual(sample.attracted);
    expect(sample.attracted).toBeGreaterThanOrEqual(sample.mice.reduce((n, m) => n + m.seen, 0));
    for (const m of sample.mice) expect(mouseNames.get(m.type)).toBe(m.name);
  }
  const gaps = coverage();
  for (const [status, , key] of gaps) {
    if (status === 'No recorded acquisition source')
      expect(pastSources.has(key) || archiveSightings.has(key)).toBe(false);
  }
});
test('availability preserves overlapping evidence and unknown items stay unclassified', () => {
  expect(availability).toEqual(availabilityIndex(items, shops, locations, maps));
  expect(availabilityFromUrl('toString')).toBe('');
  expect(availabilityFromUrl('limited')).toBe('limited');
  expect(itemAvailability(3526)).toEqual(['seasonal', 'limited']);
  expect(itemAvailability(2234)).toContain('retired');
  expect(itemAvailability(32)).toEqual(['permanent']);
  expect(itemAvailability(byType.get('gouda_cheese')!.id)).toEqual(['permanent']);
  expect(itemAvailability(-1)).toEqual(['unknown']);
});
