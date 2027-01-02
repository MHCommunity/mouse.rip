import { expect, test } from 'bun:test';
import type { LookupSelection } from '@/lib/archive-link';
import { setupSql } from '@/lib/archive-setup-sql';
import { readArchive } from '@/lib/hunt-archive';
import { archiveFixture, archiveId } from './fixtures/hunt-archive';

const source = archiveFixture();
const snapshot = readArchive({
  ...source,
  encounters: {
    ...source.ids,
    url: source.ids.url.replace('ids.json', 'encounters.json'),
    columns: ['location_id', 'cheese_id', 'stage_ids', 'mouse_id', 'hunts', 'attracted', 'catches'],
  },
});
const item = { view: 'looter', target: 2092 } as const;
const mouse = { view: 'attraction', target: 377 } as const;
test('validate numeric SQL filters and require encounters for hunt and attraction rates', () => {
  for (const patch of [{ target: -1 }, { cheese: 1.2 }, { location: NaN }])
    expect(() => setupSql(snapshot, { ...item, ...patch })).toThrow();
  expect(() => setupSql(snapshot, { ...mouse, per: 'hunt' })).toThrow();
  const old = readArchive(source);
  expect(() => setupSql(old, mouse)).toThrow();
  expect(() => setupSql(old, { ...item, per: 'hunt' })).toThrow();
  expect(setupSql(old, item).definition).toContain('NULL::BIGINT AS hunts');
});
const duckdb = Bun.which('duckdb');
const facts = `
CREATE TABLE hunts AS SELECT hunt_id, DATE '2020-01-01' + hunt_id AS hunt_date, location_id,
       cheese_id, mouse_id, attracted, caught
FROM (VALUES (1,53,1424,377,true,true),(2,53,1424,377,true,false),
             (3,53,1424,NULL,false,false),(4,53,1424,NULL,true,false),
             (5,53,1424,17,true,true),(6,53,1424,377,true,true),
             (7,53,2080,377,true,false),(8,12,1424,377,true,true))
  h(hunt_id,location_id,cheese_id,mouse_id,attracted,caught);
CREATE TABLE hunt_stage AS SELECT hunt_id, hunt_date, stage_id FROM hunts CROSS JOIN (VALUES (59),(49),(59)) s(stage_id)
  WHERE hunt_id <= 5;
CREATE TABLE hunt_loot AS SELECT hunt_id,hunt_date,loot_id,amount FROM hunts JOIN
  (VALUES (1,2092,2),(1,2092,3),(1,2092,-1),(2,2092,7),(3,2092,2),(5,2092,0),(5,9,55),
    (6,2092,1),(8,2092,33)) l(hunt_id,loot_id,amount) USING(hunt_id);
`;
function run(selection: LookupSelection) {
  const { definition, query } = setupSql(snapshot, selection);
  const proc = Bun.spawnSync([duckdb!, '-json', '-bail', ':memory:'], {
    stdin: Buffer.from(facts + definition + query),
  });
  expect(proc.stderr.toString()).toBe('');
  return JSON.parse(proc.stdout.toString() || '[]');
}
test.skipIf(!duckdb)('looter SQL counts distinct positive catches, all hunts and exact stage sets across pages', () => {
  const filter = { ...item, location: 53, cheese: 1424, page: 3 };
  const result = run(filter);
  expect(result).toHaveLength(2);
  expect(result[0]).toEqual({
    snapshot_id: archiveId,
    method_version: 1,
    mhct_location_id: 53,
    mhct_cheese_id: 1424,
    mhct_stage_ids: '49|59',
    hunts: 5,
    mhct_loot_id: 2092,
    catches: 2,
    drop_hunts: 1,
    total_quantity: 5,
    first_seen: '2020-01-02',
    last_seen: '2020-01-02',
    per: 'catch',
    drop_rate_pct: 50,
    quantity_per_unit: 2.5,
  });
  expect(result[1]).toMatchObject({ mhct_stage_ids: '-', hunts: 1, drop_hunts: 1 });
  expect(run({ ...filter, per: 'hunt' })[0]).toMatchObject({ per: 'hunt', drop_rate_pct: 20, quantity_per_unit: 1 });
  expect(run({ ...item, cheese: 2080 })).toEqual([]);
});
test.skipIf(!duckdb)(
  'attraction SQL includes unknown attracted mice and misses but excludes failed attractions',
  () => {
    const result = run({ ...mouse, location: 53 });
    expect(result).toHaveLength(3);
    expect(result[0]).toEqual({
      snapshot_id: archiveId,
      method_version: 1,
      mhct_location_id: 53,
      mhct_cheese_id: 1424,
      mhct_stage_ids: '49|59',
      hunts: 5,
      mhct_mouse_id: 377,
      attracted_hunts: 4,
      encounters: 2,
      catches: 1,
      attraction_pct: 50,
      catch_pct: 50,
    });
    expect(result[2]).toMatchObject({ mhct_cheese_id: 2080, catch_pct: 0 });
  },
);
