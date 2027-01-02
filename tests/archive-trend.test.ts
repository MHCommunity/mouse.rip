import { expect, test } from 'bun:test';
import { readArchive } from '@/lib/hunt-archive';
import { exportTrend, readTrend, summarizeTrend, trendSql } from '@/lib/archive-trend';
import { archiveFixture, trendFixture, trendSelection } from './fixtures/hunt-archive';

const archive = readArchive(archiveFixture());

test('trend pooling weights catches and keeps both kinds of empty month distinct', () => {
  const data = readTrend(trendFixture(), archive, trendSelection);
  expect(summarizeTrend(data)).toEqual({
    observed: 62,
    catches: 210,
    drops: 21,
    quantity: 42,
    likelihood: 10,
    perCatch: 0.2,
  });
  expect(summarizeTrend([data[0]])).toMatchObject({ likelihood: 0, catches: 10, perCatch: 0 });
  expect(summarizeTrend([data[1]])).toMatchObject({ likelihood: null, catches: null, drops: null, quantity: null });
  expect(summarizeTrend([data[2]])).toMatchObject({ likelihood: null, catches: 0, drops: 0, quantity: 0 });
});

test('monthly loot must match the selected IDs and every month of the pinned archive', () => {
  const changes: ((v: ReturnType<typeof trendFixture>) => void)[] = [
    (v) => {
      v.meta.snapshot_id = 'other';
    },
    (v) => {
      v.meta.item++;
    },
    (v) => {
      v.meta.location++;
    },
    (v) => {
      v.meta.mouse++;
    },
    (v) => {
      v.data.pop();
      v.meta.count--;
    },
    (v) => {
      v.data.reverse();
    },
    (v) => {
      v.data[1].catches = 0;
    },
    (v) => {
      v.data[0].observed_days++;
    },
    (v) => {
      v.data[0].coverage = 'complete';
    },
    (v) => {
      v.data[0].drop_hunts = 11;
    },
    (v) => {
      v.data[0].total_quantity = 1;
    },
    (v) => {
      v.data[0].catches = 18;
    },
    (v) => {
      v.data[3].total_quantity = 20;
    },
  ];
  for (const change of changes) {
    const fixture = trendFixture();
    change(fixture);
    expect(() => readTrend(fixture, archive, trendSelection)).toThrow();
  }
});

test('monthly exports keep rates unrounded, IDs explicit and empty cells distinct from zeros', () => {
  const rows = readTrend(trendFixture(), archive, trendSelection);
  rows[3].catches = 201;
  const json = JSON.parse(exportTrend(archive, trendSelection, rows, 'json'));
  expect(json.map((row: { drop_likelihood: number | null }) => row.drop_likelihood)).toEqual([
    0,
    null,
    null,
    2100 / 201,
  ]);
  expect(json[3]).toMatchObject({
    snapshot_id: archive.snapshot_id,
    method_version: 1,
    mhct_mouse_id: 377,
    mhct_location_id: 53,
    mhct_loot_id: 2092,
    total_quantity: 42,
    drops_per_catch: 42 / 201,
  });
  const csv = exportTrend(archive, trendSelection, rows, 'csv');
  expect(csv).toContain(',2019-12,partial,2,10,0,0,0,0\r\n');
  expect(csv).toContain(',2020-01,missing,0,,,,,\r\n');
  expect(csv).toContain(',2020-02,complete,29,0,0,0,,\r\n');
});

test('trend SQL includes only validated dates, snapshot and MHCT IDs', () => {
  const sql = trendSql(archive, trendSelection, '2019-12', '2020-03');
  expect(sql).toContain(archive.snapshot_id);
  expect(sql).toContain('caught AND mouse_id = 377 AND location_id = 53');
  expect(sql).toContain('WHERE loot_id = 2092');
  expect(sql).toContain("hunt_date < DATE '2020-03-01' + INTERVAL '1 month'");
  for (const date of ["2020-03' OR 1=1 --", '2020-13', '2019-11']) {
    expect(() => trendSql(archive, trendSelection, '2019-12', date)).toThrow();
  }
  expect(() => trendSql({ ...archive, snapshot_id: "a' OR TRUE" }, trendSelection, '2019-12', '2020-03')).toThrow();
  expect(() => trendSql(archive, { ...trendSelection, item: 1.5 }, '2019-12', '2020-03')).toThrow();
});

test('mouse setups match the exact cheese, stage set and pooled charms in results, SQL and downloads', () => {
  const setup = { cheese: 1424, stages: [49, 59], charm: 'any' as const };
  const query = { ...trendSelection, setup };
  const fixture = trendFixture();
  const input = { ...fixture, meta: { ...fixture.meta, setup } };
  const rows = readTrend(input, archive, query);
  expect(() => readTrend(fixture, archive, query)).toThrow();
  expect(() => readTrend(input, archive, trendSelection)).toThrow();
  for (const bad of [
    { ...setup, stages: [49] },
    { ...setup, cheese: 2080 },
    { ...setup, charm: 0 },
  ]) {
    expect(() => readTrend({ ...input, meta: { ...input.meta, setup: bad } }, archive, query)).toThrow();
  }
  const json = JSON.parse(exportTrend(archive, query, rows, 'json'));
  expect(json[0]).toMatchObject({ mhct_cheese_id: 1424, mhct_stage_ids: '49|59', charm: 'any' });
  expect(exportTrend(archive, query, rows, 'csv')).toContain(',1424,49|59,any,');
  const sql = (stages: number[]) => trendSql(archive, { ...query, setup: { ...setup, stages } }, '2019-12', '2020-03');
  expect(sql([49, 59])).toContain('cheese_id = 1424');
  expect(sql([49, 59])).toContain('list_sort(list_distinct(list(stage_id))) = [49, 59]');
  expect(sql([])).toContain('list_sort(list_distinct(list(stage_id))) = []');
  for (const bad of [[49, 49], [59, 49], [-1], [1.5], Array.from({ length: 17 }, (_, i) => i)])
    expect(() => sql(bad)).toThrow();
});

test('all mice require an exact setup and keep the four charm choices distinct', () => {
  const { data, meta } = trendFixture();
  const { location, item, snapshot_id, count } = meta;
  const options = [
    ['any', 'any', ''],
    [null, 'unknown', ' AND charm_id IS NULL'],
    [0, 'none', ' AND charm_id = 0'],
    [1553, '1553', ' AND charm_id = 1553'],
  ] as const;
  for (const [charm, token, filter] of options) {
    const setup = { cheese: 1424, stages: [49], charm };
    const query = { mouse: 'all' as const, location, item, setup };
    const input = { data, meta: { location, item, snapshot_id, count, setup } };
    const rows = readTrend(input, archive, query);
    const sql = trendSql(archive, query, '2019-12', '2020-03');
    expect(sql).toContain('caught AND mouse_id IS NOT NULL AND location_id = 53 AND cheese_id = 1424' + filter + '\n');
    expect(sql).toContain("'" + token + "' AS charm");
    expect(JSON.parse(exportTrend(archive, query, rows, 'json'))[0]).toMatchObject({
      mhct_mouse_id: null,
      charm: token,
    });
    expect(exportTrend(archive, query, rows, 'csv')).toContain(',1,,53,2092,1424,49,' + token + ',');
    expect(() => readTrend({ ...input, meta: { ...input.meta, mouse: 377 } }, archive, query)).toThrow();
    expect(() => readTrend(input, archive, { ...query, setup: { ...setup, charm: charm === 0 ? null : 0 } })).toThrow();
  }
  expect(() => trendSql(archive, { ...trendSelection, mouse: 'all' }, '2019-12', '2020-03')).toThrow();
  expect(() =>
    trendSql(archive, { ...trendSelection, setup: { cheese: 1424, stages: [], charm: 0 } }, '2019-12', '2020-03'),
  ).toThrow();
});
