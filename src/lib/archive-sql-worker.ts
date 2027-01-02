import { setupColumns, type SetupData } from './archive-setup-data';
import { downloadError, rangeReader } from './archive-ranges';
import * as duckdb from '@duckdb/duckdb-wasm/blocking';
import type { LocalFile } from './archive-folder';
import tables from '../data/archive-schema.json';
import sample from '../data/archive-sample.json';
import { archiveViews, attractionView } from './archive-views';
import {
  previewLimit,
  selectQuery,
  type Preview,
  type SqlMessage,
  type SqlProgress,
  type SqlReply,
} from './archive-sql';

type QueryRequest = { sql: string; files?: LocalFile[]; setup?: SetupData; transferMiB?: number };

// Messages posted during a blocking query still reach the page straight away.
const progress: SqlProgress = { stage: 'engine', opened: 0, files: 0, bytes: 0 };
function report(change: Partial<SqlProgress>) {
  self.postMessage({ progress: Object.assign(progress, change) } satisfies SqlMessage);
}

async function database({ files, setup, transferMiB }: QueryRequest) {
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
  const remote = files?.filter((f) => 'url' in f.data).length;
  if (remote) report({ stage: 'files', files: remote });
  const handle = await rangeReader(files ?? [], transferMiB, (bytes) =>
    // Each footer is one read, so the reads before the query count the files opened.
    report({ bytes: progress.bytes + bytes, opened: progress.opened + (progress.stage === 'files' ? 1 : 0) }),
  );
  function blocked(): never {
    throw new Error('Network access is disabled for SQL.');
  }
  Object.defineProperties(globalThis, {
    fetch: { value: blocked },
    XMLHttpRequest: { value: blocked },
    WebSocket: { value: blocked },
    importScripts: { value: blocked },
  });
  const allowed = ["'result.parquet'"];
  conn.query(`SET threads=1; SET memory_limit='${files ? '256MB' : '128MB'}'; SET temp_directory='';`);
  if (files) {
    // SQL sees only generated names for the verified File handles. No path or SQL comes from the folder.
    for (const { name, columns, view } of tables) {
      if (view) continue;
      const parts = files
        .filter((f) => f.table === name)
        .map(({ data, rows }, i) => {
          const key = name + '_' + i + '.parquet';
          db.registerFileHandle(key, handle(data), duckdb.DuckDBDataProtocol.BROWSER_FILEREADER, true);
          const path = "'" + key + "'";
          const info = conn.query(`DESCRIBE SELECT * FROM read_parquet(${path})`);
          if (
            info.numRows !== columns.length ||
            columns.some(
              ([field, type], j) => info.getChildAt(0)?.get(j) !== field || info.getChildAt(1)?.get(j) !== type,
            )
          )
            throw new Error('Unexpected Parquet columns in ' + name + '.');
          const count = conn.query(`SELECT count(*) FROM read_parquet(${path})`);
          if (Number(count.getChildAt(0)?.get(0)) !== rows) throw new Error('Unexpected row count in ' + name + '.');
          allowed.push(path);
          return path;
        });
      const source = parts.length
        ? `* FROM read_parquet([${parts.join(',')}], hive_partitioning=false)`
        : columns.map(([column, type]) => 'NULL::' + type + ' AS ' + column).join(',') + ' WHERE false';
      conn.query(`CREATE VIEW ${name} AS SELECT ${source}`);
    }
  } else if (!setup) {
    for (const [table, encoded] of Object.entries(sample)) {
      db.registerFileBuffer(
        table + '.parquet',
        Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)),
      );
      conn.query(`CREATE TABLE ${table} AS SELECT * FROM read_parquet('${table}.parquet')`);
    }
  }
  if (files || !setup) conn.query(archiveViews + attractionView);
  if (setup) {
    const columns = setupColumns(setup.loot).map((column) => column.join(' '));
    conn.query('CREATE TEMP TABLE setup_counts (' + columns.join(', ') + ')');
    if (setup.csv) {
      db.registerFileText('setups.csv', setup.csv);
      conn.query("COPY setup_counts FROM 'setups.csv' (FORMAT CSV, HEADER false, DELIMITER ',')");
    }
  }
  conn.query(`SET autoinstall_known_extensions=false; SET autoload_known_extensions=false;
 SET allowed_paths=[${allowed.join(',')}]; SET enable_external_access=false; SET lock_configuration=true;`);
  return { db, conn };
}

async function execute(request: QueryRequest): Promise<Preview> {
  const query = selectQuery(request.sql);
  const { db, conn } = await database(request);
  // DuckDB's own percentage is no use here. Queries that take a minute finish while it reads 4% or 15%.
  report({ stage: 'query' });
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

self.onmessage = async ({ data }: MessageEvent<QueryRequest>) => {
  let reply: SqlReply;
  try {
    reply = { result: await execute(data) };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Query failed';
    reply = {
      error: message.endsWith(downloadError)
        ? downloadError
        : message
            .replace(/^(?:Invalid Error: )?Error: (?=Query (?:request|transfer) limit reached)/, '')
            .split(/Please try installing|Alternatively, consider/)[0]
            .trim()
            .slice(0, 600),
    };
  }
  self.postMessage(reply);
};
