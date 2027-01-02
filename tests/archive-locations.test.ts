import { expect, test } from 'bun:test';
import { exportLocationLoot, locationLootSql, matchingLoot, mouseLoot } from '@/lib/archive-locations';
import { readArchive } from '@/lib/hunt-archive';
import { archiveFixture, archiveId } from './fixtures/hunt-archive';

const archive = readArchive(archiveFixture());
const row = {
  month: null,
  mhct_mouse_id: 1452,
  mhct_loot_id: 494,
  mhct_location_id: 5003,
  catches: 50,
  drop_hunts: 4,
  total_quantity: 12,
  min: 3,
  max: 3,
  first_seen: '2019-12-31',
  last_seen: '2020-03-10',
};

function page(data: unknown[], offset = 0, total = data.length) {
  const next = offset + data.length;
  return {
    data,
    meta: {
      snapshot_id: archiveId,
      count: data.length,
      offset,
      total,
      limit: 1000,
      has_more: next < total,
      next_offset: next < total ? next : null,
    },
  };
}

async function read(...pages: ReturnType<typeof page>[]) {
  const saved = globalThis.fetch;
  const controller = new AbortController();
  let index = 0;
  try {
    globalThis.fetch = ((url: URL) => {
      expect(url.pathname).toBe('/history/mouse-loot/1452');
      expect(Object.fromEntries(url.searchParams)).toEqual({
        id_type: 'mhct',
        interval: 'all',
        snapshot: archiveId,
        limit: '1000',
        offset: String(1000 * index),
      });
      return Response.json(pages[index++]);
    }) as unknown as typeof fetch;
    const result = await mouseLoot(archive, 1452, controller.signal);
    expect(index).toBe(pages.length);
    return result;
  } finally {
    globalThis.fetch = saved;
  }
}

const first = page(
  Array.from({ length: 1000 }, (_, mhct_loot_id) => ({ ...row, mhct_loot_id })),
  0,
  1001,
);
test('pinned pages sort by catches and exact source IDs without losing unmapped drops', async () => {
  const last = page([{ ...row, mhct_location_id: 53, catches: 51, location_id: null }], 1000, 1001);
  const rows = await read(first, last);
  expect(rows).toHaveLength(1001);
  expect(rows[0].mhct_location_id).toBe(53);
  expect(matchingLoot(rows, { mouse: 1452, item: 494, location: 5003 })).toEqual([row]);
  expect(matchingLoot(rows, { mouse: 1452, item: 0 })).toHaveLength(1);
  expect(await read(page([]))).toEqual([]);
});

test('never combine inconsistent pages or present truncated totals as a complete list', async () => {
  const second = page([{ ...row, mhct_location_id: 53 }], 1000, 1001);
  for (const patch of [{ snapshot_id: 'new' }, { offset: 0 }, { total: 1002 }, { next_offset: 1000 }, { count: 0 }]) {
    await expect(read(first, { ...second, meta: { ...second.meta, ...patch } })).rejects.toThrow();
  }
  await expect(read(first, page([row], 1000, 1001))).rejects.toThrow();
  await expect(read(page([row], 0, 3))).rejects.toThrow();
});

test('location counts, positive quantities, dates and grain must agree', async () => {
  for (const patch of [
    { mhct_mouse_id: 7 },
    { month: '2020-03' },
    { drop_hunts: 51 },
    { total_quantity: 13 },
    { min: 4 },
    { first_seen: '2017-01-01' },
    { last_seen: '2020-04-01' },
    { last_seen: '2019-12-30' },
  ]) {
    await expect(read(page([{ ...row, ...patch }]))).rejects.toThrow();
  }
  await expect(read(page([row, { ...row, mhct_loot_id: 7, catches: 51 }]))).rejects.toThrow();
});

test('downloads preserve denominators and exact IDs without copying source names into CSV', async () => {
  const rows = await read(page([{ ...row, item_name: '=formula' }]));
  const json = JSON.parse(exportLocationLoot(archive, rows, 'json'));
  expect(json[0]).toMatchObject({
    mhct_location_id: 5003,
    snapshot_id: archiveId,
    drop_likelihood: 8,
    drops_per_catch: 0.24,
    catches: 50,
  });
  expect(exportLocationLoot(archive, rows, 'csv')).not.toContain('formula');
  const sql = locationLootSql(archive, { mouse: 1452, item: 494, location: 5003 });
  expect(sql).toContain('caught AND mouse_id = 1452 AND location_id = 5003');
  expect(sql).toContain('amount > 0 AND loot_id = 494');
  expect(() => locationLootSql(archive, { mouse: -1 })).toThrow();
});
