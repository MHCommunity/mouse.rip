import { z } from './archive-zod';

export const archiveEndpoint = 'https://api.mouse.rip/history/manifest';
export const snapshotId = z.string().regex(/^[a-f0-9]{16}-[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/);
const count = z.int().nonnegative();
const file = z.object({ url: z.string(), bytes: z.int().positive(), sha256: z.string().regex(/^[a-f0-9]{64}$/) });
const dataset = z.enum(['mouse-loot', 'item-droppers', 'item-drop-rates']);
const fields = z.array(z.string().min(1)).nonempty();
const manifest = z.object({
  schema_version: z.literal(1),
  method_version: z.literal(1),
  snapshot_id: snapshotId,
  review_required: z.literal(false),
  coverage: z.object({
    first_hunt: z.iso.datetime(),
    last_hunt: z.iso.datetime(),
    missing_days: z.array(z.iso.date()),
    months: z
      .array(
        z.object({
          month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
          hunts: count,
          catches: count,
          observed_days: count,
          partial: z.boolean(),
        }),
      )
      .nonempty(),
  }),
  counts: z.object({ hunts: z.int().positive(), catches: count, orphan_loot_rows: count, orphan_stage_rows: count }),
  daily_loot: z
    .array(file.extend({ location: count, bytes: z.int().positive().max(2097152) }))
    .nonempty()
    .optional(),
  hunt_files: file.extend({ bytes: z.int().positive().max(2097152) }).optional(),
  equipment: file.extend({ bytes: z.int().positive().max(2097152) }).optional(),
  overview: file.extend({ bytes: z.int().positive().max(2097152) }).optional(),
  encounters: file
    .extend({
      bytes: z.int().positive().max(2097152),
      columns: z.tuple([
        z.literal('location_id'),
        z.literal('cheese_id'),
        z.literal('stage_ids'),
        z.literal('mouse_id'),
        z.literal('hunts'),
        z.literal('attracted'),
        z.literal('catches'),
      ]),
    })
    .optional(),
  ids: file.extend({ fields }),
  bulk: z.object({
    columns: fields,
    files: z
      .array(
        z.object({
          dataset,
          parts: z.array(file.extend({ part: z.int(), rows: count })).length(16),
        }),
      )
      .length(3),
  }),
});

export type HuntArchive = z.infer<typeof manifest>;
export type ArchiveMonth = HuntArchive['coverage']['months'][number];

export function archiveSnapshot(hash: string) {
  const ids = new URLSearchParams(hash.replace(/^#/, '')).getAll('snapshot');
  if (ids.length === 0) return undefined;
  return ids.length === 1 && snapshotId.safeParse(ids[0]).success ? ids[0] : null;
}

export function readArchive(value: unknown, pinned?: string): HuntArchive {
  const archive = manifest.parse(value);
  const { snapshot_id, coverage, counts, ids, bulk } = archive;
  if (pinned !== undefined && pinned !== snapshot_id) throw new Error('Wrong archive snapshot');

  let hunts = 0;
  let catches = 0;
  let previous: number | undefined;
  for (const row of coverage.months) {
    const [year, month] = row.month.split('-').map(Number);
    const index = year * 12 + month;
    const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
    if (
      (previous !== undefined && index !== previous + 1) ||
      row.catches > row.hunts ||
      row.observed_days > days ||
      row.observed_days > row.hunts ||
      Boolean(row.hunts) !== Boolean(row.observed_days) ||
      row.partial !== row.observed_days < days
    )
      throw new Error('Invalid archive month');
    previous = index;
    hunts += row.hunts;
    catches += row.catches;
  }
  if (
    hunts !== counts.hunts ||
    catches !== counts.catches ||
    Date.parse(coverage.first_hunt) > Date.parse(coverage.last_hunt)
  ) {
    throw new Error('Invalid archive coverage');
  }

  // Only offer downloads from this release, even if the API returns a stale or malformed link.
  const root = 'https://mhct-history.mouse.rip/mhct/snapshots/' + snapshot_id + '/';
  const locations = new Set<number>();
  for (const part of archive.daily_loot ?? []) {
    if (locations.has(part.location) || part.url !== root + 'daily-loot/' + part.location + '.json')
      throw new Error('Invalid daily loot file');
    locations.add(part.location);
  }
  if (archive.hunt_files && archive.hunt_files.url !== root + 'hunt-files.json')
    throw new Error('Wrong hunt file origin');
  if (archive.equipment && archive.equipment.url !== root + 'equipment.json') throw new Error('Wrong equipment origin');
  if (archive.overview && archive.overview.url !== root + 'overview.json') throw new Error('Wrong overview origin');
  if (archive.encounters && archive.encounters.url !== root + 'encounters.json')
    throw new Error('Wrong encounter origin');
  if (ids.url !== root + 'ids.json' || new Set(bulk.files.map((group) => group.dataset)).size !== 3) {
    throw new Error('Incomplete archive downloads');
  }
  for (const group of bulk.files) {
    for (const [i, part] of group.parts.entries()) {
      const name = group.dataset + '/part-' + String(i + 1).padStart(2, '0') + '.json.gz';
      if (part.part !== i + 1 || part.url !== root + name) throw new Error('Invalid archive download');
    }
  }
  return archive;
}

// The manifest uses zero counts for empty calendar slots. Leave them blank for spreadsheets and null for JSON.
export function exportMonths(archive: HuntArchive, months: ArchiveMonth[], format: 'csv' | 'json') {
  const rows = months.map(({ month, observed_days, partial, hunts, catches }) => ({
    snapshot_id: archive.snapshot_id,
    method_version: archive.method_version,
    month,
    coverage: !observed_days ? 'missing' : partial ? 'partial' : 'complete',
    observed_days,
    hunts: observed_days ? hunts : null,
    catches: observed_days ? catches : null,
  }));
  return exportArchiveRows(rows, format);
}

export function exportArchiveRows(rows: Record<string, string | number | null>[], format: 'csv' | 'json') {
  if (format === 'json') return JSON.stringify(rows, null, 2) + '\n';
  // Values are validated IDs, dates, fixed labels and counts.
  return [Object.keys(rows[0]).join(','), ...rows.map((row) => Object.values(row).join(','))].join('\r\n') + '\r\n';
}

export async function readSnapshotFile(source: z.infer<typeof file>, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(source.url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
    redirect: 'manual',
  });
  if (!response.ok) throw new Error('Unavailable snapshot file');
  const data = await response.arrayBuffer();
  if (data.byteLength !== source.bytes) throw new Error('Wrong snapshot size');
  const digest = await crypto.subtle.digest('SHA-256', data);
  const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  if (hash !== source.sha256) throw new Error('Wrong snapshot file');
  signal.throwIfAborted();
  return JSON.parse(new TextDecoder().decode(data));
}
