import { z } from 'zod';
import { archiveEndpoint, type HuntArchive } from './hunt-archive';

const count = z.int().nonnegative();
const selection = z.object({ mouse: count, location: count, item: count });
export type LootSelection = z.infer<typeof selection>;
const month = z.object({
  month: z.string(),
  coverage: z.enum(['missing', 'partial', 'complete']),
  observed_days: count,
  catches: count.nullable(),
  drop_hunts: count.nullable(),
  total_quantity: count.nullable(),
});
export type LootMonth = z.infer<typeof month>;
const trend = z.object({
  meta: selection.extend({ snapshot_id: z.string(), count, setup: z.never().optional() }),
  data: z.array(month).max(1000),
});

const pageSize = 1000;
const idPage = z.object({
  meta: z.object({
    snapshot_id: z.string(),
    offset: count,
    count,
    total: count,
    limit: z.literal(pageSize),
    has_more: z.boolean(),
    next_offset: count.nullable(),
  }),
  data: z.array(z.object({ id: count, name: z.string().nullable() })).max(pageSize),
});

async function request(url: URL, signal: AbortSignal) {
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) });
  if (!response.ok) throw new Error('Archive request failed');
  return response.json();
}

export async function archiveChoices(kind: 'mice' | 'locations' | 'loot', snapshot: string, signal: AbortSignal) {
  const rows = new Map<number, string>();
  let total: number | undefined;
  for (;;) {
    const url = new URL('ids/' + kind, archiveEndpoint);
    const offset = rows.size;
    url.search = new URLSearchParams({ snapshot, offset: String(offset), limit: String(pageSize) }).toString();
    const { data, meta } = idPage.parse(await request(url, signal));
    total ??= meta.total;
    const next = offset + data.length;
    if (
      meta.snapshot_id !== snapshot ||
      meta.total !== total ||
      meta.offset !== offset ||
      meta.count !== data.length ||
      data.length !== Math.min(pageSize, total - offset) ||
      meta.has_more !== next < total ||
      meta.next_offset !== (next < total ? next : null)
    ) {
      throw new Error('Incomplete archive index');
    }
    for (const { id, name } of data) {
      if (rows.has(id)) throw new Error('Repeated archive ID');
      rows.set(id, name?.trim() || 'Unknown');
    }
    if (!meta.has_more) break;
  }
  const names = new Set<string>();
  const repeated = new Set<string>();
  for (const name of rows.values()) {
    if (names.has(name)) repeated.add(name);
    names.add(name);
  }
  return [...rows]
    .map(([id, name]) => ({
      value: String(id),
      aliases: String(id),
      name: repeated.has(name) || name === 'Unknown' ? name + ' (MHCT ' + id + ')' : name,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
}

export function readTrend(input: unknown, archive: HuntArchive, query: LootSelection) {
  const { meta, data } = trend.parse(input);
  const calendar = archive.coverage.months;
  if (
    meta.snapshot_id !== archive.snapshot_id ||
    meta.count !== data.length ||
    data.length !== calendar.length ||
    meta.location !== query.location ||
    meta.item !== query.item ||
    meta.mouse !== query.mouse
  )
    throw new Error('Unexpected trend');
  for (const [i, row] of data.entries()) {
    const expected = calendar[i];
    const coverage = !expected.observed_days ? 'missing' : expected.partial ? 'partial' : 'complete';
    if (row.month !== expected.month || row.observed_days !== expected.observed_days || row.coverage !== coverage)
      throw new Error('Inconsistent archive coverage');
    const { catches, drop_hunts, total_quantity } = row;
    if (coverage === 'missing') {
      if (catches !== null || drop_hunts !== null || total_quantity !== null)
        throw new Error('Observations without coverage');
    } else if (
      catches === null ||
      catches > expected.catches ||
      drop_hunts === null ||
      drop_hunts > catches ||
      total_quantity === null ||
      total_quantity < drop_hunts ||
      (!drop_hunts && total_quantity)
    ) {
      throw new Error('Inconsistent drop counts');
    }
  }
  return data;
}

export async function fetchTrend(archive: HuntArchive, query: LootSelection, signal: AbortSignal) {
  const url = new URL('trend', archiveEndpoint);
  const { mouse, location, item } = selection.parse(query);
  url.search = new URLSearchParams({
    snapshot: archive.snapshot_id,
    id_type: 'mhct',
    mouse: String(mouse),
    location: String(location),
    item: String(item),
  }).toString();
  return readTrend(await request(url, signal), archive, query);
}

// Sparse months with catches but no positive item rows still contribute to the denominator.
export function summarizeTrend(rows: LootMonth[]) {
  let catches = 0,
    drops = 0,
    quantity = 0,
    observed = 0;
  for (const row of rows) {
    if (row.catches === null) continue;
    observed += row.observed_days;
    catches += row.catches;
    drops += row.drop_hunts!;
    quantity += row.total_quantity!;
  }
  return {
    observed,
    catches: observed ? catches : null,
    drops: observed ? drops : null,
    quantity: observed ? quantity : null,
    likelihood: catches ? (100 * drops) / catches : null,
    perCatch: catches ? quantity / catches : null,
  };
}
