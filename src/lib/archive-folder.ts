import { z } from './archive-zod';
import schema from '@/data/archive-schema.json';
import { snapshotId, readSnapshotFile, type HuntArchive } from './hunt-archive';
import { archiveViews, attractionView } from './archive-views';

const count = z.int().nonnegative();
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const manifest = z.object({
  snapshot_id: snapshotId,
  schema_version: z.literal(1),
  method_version: z.literal(1),
  review_required: z.boolean(),
  audit: z.object({
    first_hunt: count,
    last_hunt: count,
    hunts: count.positive(),
    loot_rows: count,
    stage_rows: count,
    orphan_loot_rows: count,
    orphan_stage_rows: count,
    missing_days: z.array(z.iso.date()),
  }),
  parquet: z.object({
    schema_version: z.literal(1),
    date_granularity: z.literal('UTC day'),
    schemas: z.record(z.string(), z.record(z.string(), z.string())),
    sql: z.array(z.object({ file: z.string(), sha256: hash })),
    excluded: z.object({ orphan_loot_rows: count, orphan_stage_rows: count }),
    files: z
      .array(
        z.object({
          file: z.string(),
          table: z.string(),
          url: z.string().optional(),
          year: z.int().min(1000).max(9999).nullable(),
          rows: count,
          bytes: count.positive().max(128 * 1024 * 1024),
          sha256: hash,
        }),
      )
      .min(1)
      .max(1024),
  }),
});

export type LocalFile = {
  table: string;
  year: number | null;
  rows: number;
  data: File | { url: string; size: number };
};
export type LocalArchive =
  | Awaited<ReturnType<typeof openArchiveFolder>>
  | Awaited<ReturnType<typeof openRemoteArchive>>;

// A local snapshot can skip years.
export function huntYears(files: Pick<LocalFile, 'table' | 'year'>[]) {
  return [...new Set(files.filter((f) => f.table === 'hunts').map((f) => f.year!))].sort();
}

async function sha256(data: ArrayBuffer) {
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function openArchiveFolder(
  selection: File[],
  signal: AbortSignal,
  progress: (message: string) => void,
  pinned?: string,
) {
  const paths = new Map(selection.map((f) => [f.webkitRelativePath.replace(/^[^/]+\//, ''), f]));
  const source = paths.get('manifest.json');
  if (!source || source.size > 2 * 1024 * 1024) throw new Error('Choose the folder with manifest.json and parquet/.');
  const info = await inventory(JSON.parse(await source.text()), pinned);
  const files = info.files.map(({ file, bytes, ...rest }) => {
    const data = paths.get(file);
    if (!data || data.size !== bytes) throw new Error('Missing or incomplete file: ' + file);
    return { ...rest, data };
  });
  // Hash one partition at a time. Keep the immutable File objects for lazy reads in subsequent workers.
  for (const [index, file] of files.entries()) {
    signal.throwIfAborted();
    progress('Checking file ' + (index + 1) + ' of ' + files.length + '…');
    if ((await sha256(await file.data.arrayBuffer())) !== file.sha256)
      throw new Error('Checksum mismatch in ' + file.table + '.');
  }
  signal.throwIfAborted();
  return { ...info, files, remote: false as const };
}

export async function openRemoteArchive(archive: HuntArchive, signal: AbortSignal) {
  const index = archive.hunt_files;
  if (!index) throw new Error('No published hunt files for this snapshot.');
  return publishedFiles(archive, await readSnapshotFile(index, signal));
}

export async function publishedFiles(archive: HuntArchive, input: unknown) {
  const info = await inventory(input, archive.snapshot_id);
  const { audit } = info;
  if (
    info.review ||
    audit.hunts !== archive.counts.hunts ||
    audit.orphan_loot_rows !== archive.counts.orphan_loot_rows ||
    audit.orphan_stage_rows !== archive.counts.orphan_stage_rows ||
    info.first !== archive.coverage.first_hunt.slice(0, 10) ||
    info.last !== archive.coverage.last_hunt.slice(0, 10)
  )
    throw new Error('The published hunt files disagree with the snapshot.');
  const files = info.files.map(({ file, bytes, url, ...rest }) => {
    if (url !== 'https://mhct-history.mouse.rip/mhct/snapshots/' + info.id + '/' + file)
      throw new Error('Invalid hunt download URL.');
    return { ...rest, data: { url, size: bytes } };
  });
  return { ...info, files, remote: true as const };
}

async function inventory(input: unknown, pinned?: string) {
  const parsed = manifest.safeParse(input);
  if (!parsed.success) throw new Error('Choose a supported MHCT export with yearly Parquet files.');
  const { snapshot_id: id, parquet, audit, review_required: review } = parsed.data;
  if (pinned && pinned !== id) throw new Error('Choose the folder for the snapshot shown above.');
  // Never execute SQL from a selected folder. The bundled views must match the export.
  // Earlier exports have the same views without the monthly attraction macro.
  const viewHash = parquet.sql.find((entry) => entry.file === 'views.sql')?.sha256;
  const matches = async (sql: string) => (await sha256(new TextEncoder().encode(sql.trimStart()).buffer)) === viewHash;
  if (!(await matches(archiveViews + attractionView)) && !(await matches(archiveViews)))
    throw new Error('The snapshot uses a different version of the hunt views.');
  const date = (seconds: number) => new Date(seconds * 1000).toISOString().slice(0, 10);
  const first = date(audit.first_hunt);
  const last = date(audit.last_hunt);
  const years = new Set(parquet.files.filter((f) => f.table === 'hunts' && f.rows > 0).map((f) => f.year));
  if (
    !years.has(Number(first.slice(0, 4))) ||
    !years.has(Number(last.slice(0, 4))) ||
    parquet.files.some(
      ({ year }) =>
        year !== null && (!years.has(year) || year < Number(first.slice(0, 4)) || year > Number(last.slice(0, 4))),
    )
  )
    throw new Error('The yearly files disagree with the hunt dates.');
  const facts = new Map([
    ['hunts', audit.hunts],
    ['hunt_loot', audit.loot_rows - audit.orphan_loot_rows],
    ['hunt_stage', audit.stage_rows - audit.orphan_stage_rows],
  ]);
  if (
    parquet.excluded.orphan_loot_rows !== audit.orphan_loot_rows ||
    parquet.excluded.orphan_stage_rows !== audit.orphan_stage_rows ||
    audit.first_hunt > audit.last_hunt
  )
    throw new Error('The snapshot audit and Parquet inventory disagree.');
  const tables = schema.filter((t) => !t.view);
  for (const { name, columns } of tables) {
    const declared = parquet.schemas[facts.has(name) ? name : 'dimension'];
    const parts = parquet.files.filter((f) => f.table === name);
    if (
      !declared ||
      Object.keys(declared).length !== columns.length ||
      columns.some(([key, type]) => declared[key] !== type)
    )
      throw new Error('Unsupported schema for ' + name + '.');
    if (!parts.length || (facts.has(name) && parts.reduce((n, f) => n + f.rows, 0) !== facts.get(name)))
      throw new Error('Incomplete snapshot table: ' + name);
  }
  const seen = new Set<string>();
  const files = parquet.files.map(({ table, file, rows, year, bytes, sha256, url }) => {
    const part = /^parquet\/(hunts|hunt_loot|hunt_stage)\/year=(\d{4})\/data_\d+\.parquet$/.exec(file);
    const valid = facts.has(table)
      ? part
        ? part[1] === table && Number(part[2]) === year
        : file === 'parquet/' + table + '/empty.parquet' && year === null && rows === 0
      : year === null && tables.some((t) => t.name === table) && file === 'parquet/dimensions/' + table + '.parquet';
    if (!valid || seen.has(file)) throw new Error('Unexpected or duplicate snapshot file.');
    seen.add(file);
    return { table, file, year, rows, bytes, sha256, url };
  });
  return { id, review, audit, first, last, files };
}
