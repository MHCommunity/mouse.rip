import { expect, test } from 'bun:test';
import { compareEquipment, equipmentSql, readEquipmentIndex, validEquipment } from '@/lib/archive-equipment';
import { archiveDraftHash, equipmentHash, readArchiveLink, type EquipmentSelection } from '@/lib/archive-link';
import { readArchive } from '@/lib/hunt-archive';
import { archiveFixture } from './fixtures/hunt-archive';

const fixture = archiveFixture();
const source = { ...fixture.ids, url: fixture.ids.url.replace('ids.json', 'equipment.json') };
const archive = readArchive({ ...fixture, equipment: source });
const file = { ...source, url: source.url.replace('equipment.json', 'equipment/377-0.json'), part: 0, mouse: 377 };
const index = readEquipmentIndex(source, {
  traps: [{ id: 7, name: 'Trap' }],
  bases: [
    { id: 8, name: 'Gift' },
    { id: 9, name: 'Seasonal' },
    { id: 0, name: null },
  ],
  gift_base_id: 8,
  files: [file],
});
const query: EquipmentSelection = {
  mouse: 377,
  location: 53,
  item: 2092,
  from: '2019-12',
  through: '2020-03',
  trap: 'any',
  base: 'any',
  compareTrap: 'any',
  compareBase: 'except-gift',
};
const rows = [
  [53, 201912, 7, 8, 4, 2, [[2092, 1, 3]]],
  [53, 201912, 7, 9, 6, 5, [[2092, 2, 2]]],
  [53, 202003, 7, 0, 1, 0, []],
  [53, 202003, null, null, 9, 3, []],
  [55, 202003, 7, 9, 7, 7, [[2092, 7, 7]]],
];

test('match equipment across covered UTC months and include misses and zero-drop catches', () => {
  const result = compareEquipment(archive, index, query, [rows.slice(0, 2), rows.slice(2)]);
  expect(result).toMatchObject({ missing: 1, partial: 1, overlap: 16 });
  expect(result.results[0]).toMatchObject({
    encounters: 20,
    catches: 10,
    catch_pct: 50,
    drop_hunts: 3,
    drop_pct: 30,
    total_quantity: 5,
  });
  expect(result.results[1]).toMatchObject({
    encounters: 16,
    catches: 8,
    catch_pct: 50,
    drop_hunts: 2,
    drop_pct: 25,
    total_quantity: 2,
  });
});
test('separate missing coverage, unknown equipment, numeric zero, no encounters and no drops', () => {
  const run = (change: Partial<EquipmentSelection>) =>
    compareEquipment(archive, index, { ...query, ...change }, [rows]).results[0];
  expect(run({ trap: 'unknown', base: 'unknown' })).toMatchObject({ encounters: 9, catches: 3, drop_pct: 0 });
  expect(run({ base: 0 })).toMatchObject({ encounters: 1, catch_pct: 0, drop_pct: null });
  expect(run({ location: 66 })).toMatchObject({ encounters: 0, catch_pct: null, drop_pct: null });
  expect(run({ from: '2020-01', through: '2020-01' })).toMatchObject({
    encounters: null,
    catches: null,
    drop_pct: null,
  });
  expect(run({ through: '2019-12', item: undefined })).toMatchObject({ catches: 7, encounters: 10, drop_hunts: null });
});
test('reject mismatched equipment files, identities and impossible counts', () => {
  expect(readArchive(fixture).equipment).toBeUndefined();
  expect(() => readArchive({ ...fixture, equipment: fixture.ids })).toThrow();
  for (const files of [
    [{ ...file, part: 1 }],
    [file, file],
    [{ ...file, mouse: 999 }],
    [{ ...file, bytes: 2097153 }],
    [{ ...file, url: 'https://example.com/' }],
  ]) {
    expect(() => readEquipmentIndex(source, { ...index, files })).toThrow();
  }
  expect(validEquipment({ ...index, gift_base_id: null }, query)).toBe(false);
  expect(validEquipment(index, { ...query, base: 3150 })).toBe(false);
  for (const bad of [
    [rows[0], rows[0]],
    [[53, 202001, 7, 9, 3, 2, []]],
    [[53, 201912, 7, 8, 1, 2, []]],
    [[53, 201912, 7, 8, 3, 2, [[2092, 3, 4]]]],
  ]) {
    expect(() => compareEquipment(archive, index, query, [bad])).toThrow();
  }
});
test('share pinned equipment choices without losing unknown or zero IDs', () => {
  const equipment: EquipmentSelection = { ...query, trap: 'unknown', base: 0, compareTrap: 7 };
  const hash = equipmentHash(archive, equipment);
  expect(readArchiveLink(hash)).toEqual({ snapshot: archive.snapshot_id, equipment });
  expect(readArchiveLink(hash + '&mouse=1')).toBe('invalidTrend');
  expect(readArchiveLink(hash.replace('2019-12', '2021-01'))).toBe('invalidTrend');
  expect(readArchiveLink(hash.replace('except-gift', '-1'))).toBe('invalidTrend');
});

test('equipment drafts pin both setups without accepting an index or gift base from the URL', () => {
  const sql = "SELECT 'A & B + C' AS gear";
  for (const equipment of [query, { ...query, item: undefined, trap: 0, compareTrap: 'unknown' as const }]) {
    const hash = archiveDraftHash(archive, { equipment, index, sql });
    expect(hash).toContain('view=equipment-sql');
    expect(hash).not.toContain('gift_base_id');
    expect(readArchiveLink(hash)).toEqual({ snapshot: archive.snapshot_id, equipment, draft: { sql } });
    expect(readArchiveLink(archiveDraftHash(archive, { equipment, index }))).toEqual({
      snapshot: archive.snapshot_id,
      equipment,
      draft: {},
    });
    for (const extra of ['&sql=another', '&side=selected', '&gift_base_id=9', '&index=other', '&compareTrap=7'])
      expect(readArchiveLink(hash + extra)).toBe('invalidTrend');
    expect(readArchiveLink(hash.replace('equipment-sql', 'equipment'))).toBe('invalidTrend');
  }
  expect(readArchiveLink(archiveDraftHash(archive, { equipment: query, index, sql: 'a'.repeat(16001) }))).toBe(
    'invalidTrend',
  );
  expect(readArchiveLink(archiveDraftHash(archive, { equipment: query, index }).replace('except-gift', 'any'))).toBe(
    'invalidTrend',
  );
});

test('equipment SQL uses verified source IDs and only reads loot when an item is selected', () => {
  const sql = equipmentSql(archive, index, query);
  expect(sql).toContain('base_id IS DISTINCT FROM 8');
  expect(sql).toContain('loot_id = 2092');
  expect(sql).toContain(archive.snapshot_id);
  expect(equipmentSql(archive, index, { ...query, item: undefined })).not.toContain('hunt_loot');
  expect(() => equipmentSql(archive, { ...index, gift_base_id: null }, query)).toThrow();
  for (const bad of [
    { base: 3150 },
    { from: '2021-04' },
    { item: -1 },
    { mouse: NaN },
    { location: 0.5 },
    { from: "2020-01' --" },
  ])
    expect(() => equipmentSql(archive, index, { ...query, ...bad })).toThrow();
});

const duckdb = Bun.which('duckdb');
test.skipIf(!duckdb)(
  'DuckDB agrees with the equipment comparison for misses, overlap, repeated drops and coverage gaps',
  () => {
    const facts = `
    CREATE TABLE hunts AS
      SELECT i AS hunt_id, DATE '2019-12-31' AS hunt_date, 377 AS mouse_id, 53 AS location_id,
             true AS attracted, i IN (1,2,5,6,7,8,9) AS caught, 7 AS trap_id, IF(i<=4,8,9) AS base_id
      FROM range(1,11) t(i)
      UNION ALL SELECT i, DATE '2020-03-01', 377, 53, true, i BETWEEN 12 AND 14,
                       IF(i=11,7,NULL), IF(i=11,0,NULL) FROM range(11,21) t(i)
      UNION ALL SELECT 21, DATE '2019-12-30', 377, 53, false, false, 7, 8
      UNION ALL SELECT 22, d::DATE, 42, 55, true, false, 7, 9
        FROM generate_series(DATE '2020-02-01', DATE '2020-03-31', INTERVAL '1 day') t(d);
    CREATE TABLE hunt_loot AS SELECT hunt_id, DATE '2019-12-31' AS hunt_date, loot_id, amount
      FROM (VALUES (1,2092,1),(1,2092,2),(2,2092,0),(3,2092,8),(5,2092,1),(6,2092,1),(7,2093,4)) l(hunt_id,loot_id,amount);
  `;
    for (const patch of [
      {},
      { trap: 'unknown', base: 'unknown', compareTrap: 7, compareBase: 0 },
      { location: 66 },
      { from: '2020-01', through: '2020-01' },
      { through: '2019-12', item: undefined },
      { from: '2020-02', through: '2020-02' },
    ] as const) {
      const q = { ...query, ...patch };
      const { results, overlap, missing, partial } = compareEquipment(archive, index, q, [rows]);
      const run = Bun.spawnSync([duckdb!, '-json', '-bail', ':memory:'], {
        stdin: Buffer.from(facts + equipmentSql(archive, index, q)),
      });
      expect(run.stderr.toString()).toBe('');
      expect(JSON.parse(run.stdout.toString())).toEqual(
        results.map((row, i) => ({
          snapshot_id: archive.snapshot_id,
          mhct_mouse_id: q.mouse,
          mhct_location_id: q.location,
          mhct_loot_id: q.item ?? null,
          from: q.from,
          through: q.through,
          missing_months: missing,
          partial_months: partial,
          shared_encounters: overlap,
          setup: i ? 'B' : 'A',
          ...row,
          trap: String(row.trap),
          base: String(row.base),
        })),
      );
    }
  },
);
