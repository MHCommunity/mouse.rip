import * as duckdb from '@duckdb/duckdb-wasm/blocking';
import sample from '../data/archive-sample.json';
import { archiveViews } from './archive-views';
import { previewLimit, selectQuery, type Preview, type SqlReply } from './archive-sql';

async function database() {
  const response = await fetch('/archive-sql/duckdb-eh.wasm.gz', { redirect: 'manual' });
  if (!response.ok || !response.body) throw new Error('Engine unavailable');
  const bytes = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const mainModule = URL.createObjectURL(new Blob([bytes], { type: 'application/wasm' }));
  const bundle = { mainModule, mainWorker: '' };
  // The package types for /blocking describe Node. Our build resolves the browser bindings.
  const runtime = (duckdb as unknown as { BROWSER_RUNTIME: typeof duckdb.DEFAULT_RUNTIME }).BROWSER_RUNTIME;
  const db = await duckdb.createDuckDB({ mvp: bundle, eh: bundle }, new duckdb.VoidLogger(), runtime);
  try {
    await db.instantiate(() => {});
  } finally {
    URL.revokeObjectURL(mainModule);
  }
  db.open({ filesystem: { reliableHeadRequests: true, allowFullHTTPReads: false, forceFullHTTPReads: false } });
  const conn = db.connect();
  conn.query(`SET custom_extension_repository='${location.origin}/archive-sql'; LOAD parquet;`);
  // Only trusted startup code loads assets. No user statement runs until both transports are closed.
  function blocked(): never {
    throw new Error('Network access is disabled for SQL.');
  }
  Object.defineProperties(globalThis, {
    fetch: { value: blocked },
    XMLHttpRequest: { value: blocked },
    WebSocket: { value: blocked },
    importScripts: { value: blocked },
  });
  for (const [table, encoded] of Object.entries(sample)) {
    db.registerFileBuffer(
      table + '.parquet',
      Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)),
    );
    conn.query(`CREATE TABLE ${table} AS SELECT * FROM read_parquet('${table}.parquet')`);
  }
  conn.query(archiveViews);
  conn.query(`SET threads=1; SET memory_limit='128MB'; SET temp_directory='';
 SET autoinstall_known_extensions=false; SET autoload_known_extensions=false;
 SET allowed_paths=['result.parquet']; SET enable_external_access=false; SET lock_configuration=true;`);
  return { db, conn };
}

async function execute(text: string): Promise<Preview> {
  const query = selectQuery(text);
  const { db, conn } = await database();
  // Materialize once so downloads match the preview even for nondeterministic expressions.
  conn.query(`CREATE TEMP TABLE limited_rows AS SELECT * FROM (\n${query}\n) LIMIT ${previewLimit + 1}`);
  const schema = conn.query('SELECT COLUMNS(*)::VARCHAR FROM limited_rows LIMIT 0').schema;
  if (schema.fields.length > 80) throw new Error('Select at most 80 columns.');
  const counts = conn.query('SELECT count(*)::INTEGER AS n FROM limited_rows');
  const truncated = Number(counts.getChildAt(0)?.get(0)) > previewLimit;
  conn.query(`CREATE TEMP VIEW preview AS SELECT * FROM limited_rows LIMIT ${previewLimit}`);
  const sizes = conn.query('SELECT sum(octet_length(encode(COLUMNS(*)::VARCHAR)))::BIGINT FROM preview');
  const columns = schema.fields.map((f) => f.name);
  const size = columns.reduce(
    (sum, c, i) => sum + c.length * previewLimit + Number(sizes.getChildAt(i)?.get(0) ?? 0),
    0,
  );
  if (size > 1024 * 1024) throw new Error('Results exceed 1 MiB. Select fewer rows or columns.');
  const table = conn.query('SELECT COLUMNS(*)::VARCHAR FROM preview');
  const vectors = columns.map((_, i) => table.getChildAt(i)!);
  const rows = Array.from({ length: table.numRows }, (_, i) => vectors.map((v) => v.get(i) as string | null));
  conn.query("COPY preview TO 'result.parquet' (FORMAT PARQUET, COMPRESSION ZSTD)");
  const parquet = new Uint8Array(db.copyFileToBuffer('result.parquet'));
  if (parquet.length > 2 * 1024 * 1024) throw new Error('Parquet output exceeds 2 MiB. Reduce the result.');
  return { columns, rows, truncated, parquet };
}

self.onmessage = async ({ data }: { data: string }) => {
  let reply: SqlReply;
  try {
    reply = { result: await execute(data) };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Query failed';
    reply = {
      error: message
        .split(/Please try installing|Alternatively, consider/)[0]
        .trim()
        .slice(0, 600),
    };
  }
  self.postMessage(reply);
};
