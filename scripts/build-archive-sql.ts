import { createHash } from 'node:crypto';
import { mkdir, readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

const dist = 'node_modules/@duckdb/duckdb-wasm/dist';
const dir = 'public/archive-sql';
const extension = 'v1.3.2/wasm_eh/parquet.duckdb_extension.wasm';
const hash = '0cd8dbaeeba5773e82254b2a2ae115d8bac33b67e55b1d5b55308796b5f86ce0';
await mkdir(dir, { recursive: true });
const target = dir + '/' + extension;
if (!(await Bun.file(target).exists())) {
  const response = await fetch('https://extensions.duckdb.org/' + extension, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error('Unable to fetch the pinned Parquet extension');
  const bytes = await response.bytes();
  if (createHash('sha256').update(bytes).digest('hex') !== hash) throw new Error('Unexpected Parquet extension');
  await Bun.write(target, bytes);
}
// Bun 1.3.9 caches the missing file’s size on the handle used for exists().
if (
  createHash('sha256')
    .update(await readFile(target))
    .digest('hex') !== hash
)
  throw new Error('Corrupt Parquet extension');
// The uncompressed Wasm exceeds the static asset size limit.
await Bun.write(dir + '/duckdb-eh.wasm.gz', gzipSync(await Bun.file(dist + '/duckdb-eh.wasm').bytes()));
const build = await Bun.build({
  entrypoints: ['src/lib/archive-sql-worker.ts'],
  outdir: dir,
  minify: true,
  target: 'browser',
  plugins: [
    {
      name: 'duckdb-browser',
      setup(builder) {
        builder.onResolve({ filter: /^@duckdb\/duckdb-wasm\/blocking$/ }, () => ({
          path: process.cwd() + '/' + dist + '/duckdb-browser-blocking.mjs',
        }));
      },
    },
  ],
});
if (!build.success) throw new AggregateError(build.logs);
