import { test, expect } from 'bun:test';
import { attractions, cohorts } from '@/lib/archive-lookup';
import { archiveDraftHash, lookupHash, readArchiveLink } from '@/lib/archive-link';
import { readArchive } from '@/lib/hunt-archive';
import { archiveFixture, archiveId } from './fixtures/hunt-archive';

const archive = readArchive(archiveFixture());
const counts = { ...archive.counts, hunts: 20, catches: 11 };
const rows = [
  [53, 1424, [49, 59], 377, 6, 6, 4],
  [53, 1424, [49, 59], 1452, 8, 8, 5],
  [53, 1424, [49, 59], null, 4, 1, 0],
  [53, 1424, [], 377, 2, 2, 2],
];

test('count unsuccessful encounters, exclude failed attractions and separate exact stage sets', () => {
  const groups = cohorts(rows, counts);
  expect(attractions(groups, 377)).toEqual([
    { location: 53, cheese: 1424, stages: [49, 59], hunts: 18, numerator: 6, denominator: 15, secondary: 4 },
    { location: 53, cheese: 1424, stages: [], hunts: 2, numerator: 2, denominator: 2, secondary: 2 },
  ]);
  expect(attractions(groups, 22)).toEqual([]);
});

test('reject broken encounter exports and out-of-snapshot sources', () => {
  for (const value of [
    rows.slice(1),
    [...rows, rows[0]],
    [[53, 1424, [], 377, 20, 10, 11]],
    [[53, 1424, [49, 49], 377, 20, 20, 11]],
  ])
    expect(() => cohorts(value, counts)).toThrow();
  expect(() =>
    readArchive({
      ...archiveFixture(),
      encounters: {
        ...archive.ids,
        url: 'https://example.com/encounters.json',
        columns: ['location_id', 'cheese_id', 'stage_ids', 'mouse_id', 'hunts', 'attracted', 'catches'],
      },
    }),
  ).toThrow('origin');
});

test('lookup links preserve exact IDs and reject unsupported denominators', () => {
  const lookup = { view: 'looter' as const, target: 0, per: 'hunt' as const, location: 53, cheese: 1424, page: 3 };
  const hash = lookupHash(archive, lookup);
  expect(readArchiveLink(hash)).toEqual({ snapshot: archiveId, lookup });
  for (const url of [
    hash + '&unknown=1',
    hash.replace('looter', 'attraction'),
    hash.replace('hunt', 'day'),
    hash.replace('target=0', 'target=all'),
  ])
    expect(readArchiveLink(url)).toBe('invalidTrend');
});

test('setup SQL links carry the selection and edits, never counts or unrecognized parameters', () => {
  const lookup = { view: 'looter' as const, target: 2092, per: 'hunt' as const, page: 2, location: 53, cheese: 1424 };
  const sql = 'SELECT * FROM setup_counts WHERE hunts > 42';
  const hash = archiveDraftHash(archive, { lookup, sql, rows: [] });
  expect(readArchiveLink(hash)).toEqual({ snapshot: archiveId, lookup, draft: { sql } });
  for (const bad of [
    hash + '&rows=1',
    hash + '&target=377',
    hash.replace('looter-sql', 'attraction-sql'),
    hash.replace('page=2', 'page=0'),
    hash + 'x'.repeat(16001),
    hash.replace('looter-sql', 'looter'),
  ])
    expect(readArchiveLink(bad)).toBe('invalidTrend');
});
