import { expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import schema from '@/data/archive-schema.json';
import { archiveFixture } from './fixtures/hunt-archive';
import { readArchive } from '@/lib/hunt-archive';
import { huntYears, openArchiveFolder, publishedFiles } from '@/lib/archive-folder';
import { archiveViews, attractionView } from '@/lib/archive-views';

function hash(text: string) {
  return createHash('sha256').update(text).digest('hex');
}

function file(path: string, text: string) {
  const f = new File([text], path.split('/').at(-1)!);
  Object.defineProperty(f, 'webkitRelativePath', { value: 'export/' + path });
  return f;
}

function fixture() {
  const schemas: Record<string, Record<string, string>> = {};
  const parts = schema
    .filter((t) => !t.view)
    .map(({ name, columns }) => {
      const fact = name.startsWith('hunt');
      schemas[fact ? name : 'dimension'] = Object.fromEntries(columns);
      return {
        table: name,
        file: fact ? 'parquet/' + name + '/year=2026/data_0.parquet' : 'parquet/dimensions/' + name + '.parquet',
        year: fact ? 2026 : null,
        bytes: name.length,
        rows: 1,
        sha256: hash(name),
      };
    });
  const excluded = { orphan_loot_rows: 2, orphan_stage_rows: 0 };
  const manifest = {
    snapshot_id: '0123456789abcdef-00000000-0000-4000-8000-000000000001',
    schema_version: 1,
    method_version: 1,
    review_required: true,
    audit: {
      first_hunt: 1797000000,
      last_hunt: 1797000000,
      hunts: 1,
      loot_rows: 3,
      stage_rows: 1,
      missing_days: [],
      ...excluded,
    },
    parquet: {
      schema_version: 1,
      date_granularity: 'UTC day',
      schemas,
      excluded,
      files: parts,
      sql: [{ file: 'views.sql', sha256: hash(archiveViews.trimStart()) }],
    },
  };
  const input = parts.map((p) => file(p.file, p.table));
  const open = (pin?: string, signal = new AbortController().signal) =>
    openArchiveFolder(
      [file('manifest.json', JSON.stringify(manifest)), file('tables.sql', 'invalid'), ...input],
      signal,
      () => {},
      pin,
    );
  return { manifest, open, input, parts };
}

test('read only inventoried Parquet files and honor the pinned snapshot', async () => {
  const { manifest, open } = fixture();
  const snapshot = await open(manifest.snapshot_id);
  expect(snapshot.files).toHaveLength(11);
  expect(snapshot.review).toBe(true);
  await expect(open('different')).rejects.toThrow('snapshot shown');
  await expect(open(undefined, AbortSignal.abort())).rejects.toThrow();
});

test('reject incompatible methods, view definitions, extra columns and incomplete inventories', async () => {
  const { manifest, open, parts } = fixture();
  manifest.method_version++;
  await expect(open()).rejects.toThrow('supported MHCT');
  manifest.method_version--;
  manifest.parquet.schemas.hunts.extra = 'UINTEGER';
  await expect(open()).rejects.toThrow('schema');
  delete manifest.parquet.schemas.hunts.extra;
  parts[0].rows++;
  await expect(open()).rejects.toThrow('Incomplete');
  parts[0].rows--;
  manifest.parquet.sql[0].sha256 = hash('unknown views');
  await expect(open()).rejects.toThrow('different version');
});

test('reject foreign paths, duplicates, missing parts and same-size corruption', async () => {
  const { open, parts, input } = fixture();
  const original = parts[0];
  parts.push(original);
  await expect(open()).rejects.toThrow('Incomplete');
  parts.pop();
  parts[0] = { ...original, file: '../other.parquet' };
  await expect(open()).rejects.toThrow('Unexpected');
  parts[0] = original;
  input.shift();
  await expect(open()).rejects.toThrow('Missing');
  input.push(file(original.file, 'X'.repeat(original.bytes)));
  await expect(open()).rejects.toThrow('Checksum mismatch');
});

test('published hunts must match the pin, review, coverage, counts and exact download paths', async () => {
  const { manifest, parts } = fixture();
  const archive = readArchive(archiveFixture());
  archive.snapshot_id = manifest.snapshot_id;
  archive.coverage.first_hunt = archive.coverage.last_hunt = new Date(manifest.audit.first_hunt * 1000).toISOString();
  archive.counts.hunts = 1;
  archive.counts.orphan_loot_rows = 2;
  manifest.parquet.sql[0].sha256 = hash((archiveViews + attractionView).trimStart());
  const root = 'https://mhct-history.mouse.rip/mhct/snapshots/' + manifest.snapshot_id + '/';
  const files = parts.map((p) => ({ ...p, url: root + p.file }));
  manifest.parquet.files = files;
  const open = () => publishedFiles(archive, manifest);
  await expect(open()).rejects.toThrow('disagree');
  manifest.review_required = false;
  expect((await open()).files[0].data.url).toBe(files[0].url);
  files[0].url += '?other';
  await expect(open()).rejects.toThrow('URL');
  files[0].url = root + files[0].file;
  archive.counts.hunts++;
  await expect(open()).rejects.toThrow('disagree');
  archive.counts.hunts--;
  archive.coverage.last_hunt = '2017-01-01T00:00:00.000Z';
  await expect(open()).rejects.toThrow('disagree');
  archive.snapshot_id = archiveFixture().snapshot_id;
  await expect(open()).rejects.toThrow('snapshot shown');
});

test('do not fetch a hunt index from a different origin or snapshot', () => {
  const fixture = archiveFixture();
  for (const url of ['https://example.org/hunt-files.json', fixture.ids.url]) {
    expect(() => readArchive({ ...fixture, hunt_files: { ...fixture.ids, url } })).toThrow('hunt file origin');
  }
});

test('list hunt years in order, skipping missing years and other tables', () => {
  const files = [2027, 2025, 2027].map((year) => ({ table: 'hunts', year }));
  expect(huntYears([...files, { table: 'hunt_loot', year: 2026 }, { table: 'mice', year: null }])).toEqual([
    2025, 2027,
  ]);
});
