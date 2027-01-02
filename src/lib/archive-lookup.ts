import { z } from 'zod';
import { archivePages } from './archive-pages';
import { stageIds } from './archive-trend';
import { archiveEndpoint, type HuntArchive } from './hunt-archive';

const id = z.int().nonnegative();
const positive = z.int().positive();
const record = z.tuple([id, id, stageIds, id.nullable(), positive, id, id]);
const drop = z.object({
  month: z.null(),
  mhct_location_id: id,
  mhct_cheese_id: id,
  mhct_stage_ids: stageIds,
  mhct_loot_id: id,
  catches: positive,
  drop_hunts: positive,
  total_quantity: positive,
  first_seen: z.iso.date(),
  last_seen: z.iso.date(),
});
type Setup = { location: number; cheese: number; stages: number[] };
type Totals = { hunts: number; attracted: number; catches: number };
type Cohort = Setup & Totals & { mice: Map<number, { seen: number; caught: number }> };
const key = (s: Setup) => [s.location, s.cheese, ...s.stages].join('/');
export function cohorts(input: unknown, counts: HuntArchive['counts']) {
  const groups = new Map<string, Cohort>();
  const pairs = new Set<string>();
  let hunts = 0,
    catches = 0;
  if (!Array.isArray(input)) throw new Error('Invalid encounters');
  for (const raw of input) {
    const [location, cheese, stages, mouse, n, seen, caught] = record.parse(raw);
    const k = key({ location, cheese, stages });
    const pair = k + ':' + mouse;
    if (seen > n || caught > seen || (mouse === null ? caught !== 0 : seen !== n) || pairs.has(pair))
      throw new Error('Invalid encounter totals');
    pairs.add(pair);
    const group = groups.get(k) ?? { location, cheese, stages, hunts: 0, attracted: 0, catches: 0, mice: new Map() };
    group.hunts += n;
    group.attracted += seen;
    group.catches += caught;
    if (mouse !== null) group.mice.set(mouse, { seen, caught });
    groups.set(k, group);
    hunts += n;
    catches += caught;
  }
  if (hunts !== counts.hunts || catches !== counts.catches) throw new Error('Incomplete encounters');
  return groups;
}
// A new snapshot gets a new manifest object. Reuse only verified counts while it is open.
const verified = new WeakMap<HuntArchive, Map<string, Cohort>>();
async function readCohorts(archive: HuntArchive, signal: AbortSignal) {
  const cached = verified.get(archive);
  if (cached) return cached;
  const file = archive.encounters;
  if (!file) return;
  const response = await fetch(file.url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
    redirect: 'manual',
  });
  if (!response.ok) throw new Error('Unavailable encounters');
  const data = await response.arrayBuffer();
  if (data.byteLength !== file.bytes) throw new Error('Wrong encounter size');
  const digest = await crypto.subtle.digest('SHA-256', data);
  const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  if (hash !== file.sha256) throw new Error('Wrong encounter file');
  signal.throwIfAborted();
  const groups = cohorts(JSON.parse(new TextDecoder().decode(data)), archive.counts);
  verified.set(archive, groups);
  return groups;
}

export type LookupRow = Setup & {
  numerator: number;
  denominator: number;
  secondary: number;
  first?: string;
  last?: string;
  hunts?: number;
};
export function attractions(groups: Map<string, Cohort>, mouse: number) {
  const rows: LookupRow[] = [];
  for (const { location, cheese, stages, hunts, attracted, mice } of groups.values()) {
    const event = mice.get(mouse);
    if (event)
      rows.push({
        location,
        cheese,
        stages,
        hunts,
        numerator: event.seen,
        denominator: attracted,
        secondary: event.caught,
      });
  }
  return rows;
}

export async function lookup(archive: HuntArchive, view: 'looter' | 'attraction', target: number, signal: AbortSignal) {
  const groups = await readCohorts(archive, signal);
  if (view === 'attraction') {
    if (!groups) throw new Error('No encounters');
    return attractions(groups, target);
  }
  const url = new URL('item-drop-rates/' + id.parse(target), archiveEndpoint);
  url.search = 'id_type=mhct&interval=all';
  const rows: LookupRow[] = [];
  const keys = new Set<string>();
  for await (const page of archivePages(url, archive.snapshot_id, signal)) {
    for (const input of page) {
      const r = drop.parse(input);
      const setup = { location: r.mhct_location_id, cheese: r.mhct_cheese_id, stages: r.mhct_stage_ids };
      const k = key(setup);
      const group = groups?.get(k);
      if (
        keys.has(k) ||
        r.mhct_loot_id !== target ||
        r.drop_hunts > r.catches ||
        r.catches > archive.counts.catches ||
        r.total_quantity < r.drop_hunts ||
        r.first_seen > r.last_seen ||
        r.first_seen < archive.coverage.first_hunt.slice(0, 10) ||
        r.last_seen > archive.coverage.last_hunt.slice(0, 10) ||
        (groups && group?.catches !== r.catches)
      )
        throw new Error('Invalid setup totals');
      keys.add(k);
      rows.push({
        ...setup,
        numerator: r.drop_hunts,
        denominator: r.catches,
        secondary: r.total_quantity,
        hunts: group?.hunts,
        first: r.first_seen,
        last: r.last_seen,
      });
    }
  }
  return rows;
}
