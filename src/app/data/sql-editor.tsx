import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { DirectoryFilters } from '@/components/field-guide/directory-filters';
import { archiveDraftHash, trendHash, locationsHash, type ArchiveDraft, type TrendDraft } from '@/lib/archive-link';
import { locationLootSql } from '@/lib/archive-locations';
import { trendSql } from '@/lib/archive-trend';
import type { HuntArchive } from '@/lib/hunt-archive';
import { monthLabel } from './month-format';
import { HEADLINE_PANEL } from '@/components/panel';
import { Button } from '@/components/ui/button';
import { ScrollRegion } from '@/components/wide-table';
import { Textarea } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import schema from '@/data/archive-schema.json';
import { examples, previewText, selectQuery, sqlHash, sqlLimit, type Preview, type SqlReply } from '@/lib/archive-sql';

function download(name: string, content: Blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(content);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function Schema() {
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  return (
    <aside className="min-w-0 rounded-xl bg-(--soft) p-4 text-sm" aria-label="SQL schema">
      <h3 className="hidden font-semibold lg:block">Schema</h3>
      <button
        className="tap-area source-link font-semibold lg:hidden"
        aria-expanded={expanded}
        aria-controls={id}
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? 'Hide schema' : 'Show schema'}
      </button>
      <div id={id} className={'mt-2 max-h-80 overflow-auto overscroll-contain lg:block' + (expanded ? '' : ' hidden')}>
        {schema.map((table) => (
          <details key={table.name} className="border-b last:border-0">
            <summary className="cursor-pointer py-2">
              <code>{table.name}</code> <span className="text-xs text-(--muted)">{table.view ? 'View' : 'Table'}</span>
            </summary>
            <dl className="space-y-2 pb-3 font-mono text-xs">
              {table.columns.map(([name, type]) => (
                <div className="flex flex-wrap justify-between gap-1" key={name}>
                  <dt className="wrap-anywhere">{name}</dt>
                  <dd className="text-(--muted)">{type}</dd>
                </div>
              ))}
            </dl>
          </details>
        ))}
      </div>
    </aside>
  );
}

const pageSize = 50;
function Results({ result }: { result: Preview }) {
  const [offset, setOffset] = useState(0);
  const { columns, rows, truncated } = result;
  const end = Math.min(rows.length, offset + pageSize);
  function save(format: 'json' | 'csv' | 'parquet') {
    const file =
      format === 'parquet'
        ? new Blob([result.parquet], { type: 'application/vnd.apache.parquet' })
        : new Blob([previewText(result, format)], { type: format === 'csv' ? 'text/csv' : 'application/json' });
    download('mhct-sample-' + (truncated ? 'preview' : 'results') + '.' + format, file);
  }
  return (
    <section className={HEADLINE_PANEL + ' min-w-0 space-y-3 p-4 text-sm'} aria-label="Query results">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h3 role="status" className="mr-auto font-semibold">
          {truncated
            ? 'First 1,000 rows'
            : rows.length === 0
              ? 'No matching rows'
              : rows.length === 1
                ? '1 row'
                : rows.length + ' rows'}
        </h3>
        {(['csv', 'json', 'parquet'] as const).map((format) => (
          <button key={format} className="tap-area source-link" onClick={() => save(format)}>
            Download {format === 'parquet' ? 'Parquet' : format.toUpperCase()}
          </button>
        ))}
      </div>
      <p className="text-(--muted)">
        {truncated ? 'Downloads include only these 1,000 rows. ' : ''}Parquet preserves column types. JSON stores values
        as text and keeps nulls.
      </p>
      <ScrollRegion className="max-h-96 overflow-auto rounded-lg border" label="Scrollable SQL results">
        <table className="w-full text-left tabular-nums">
          <thead className="sticky top-0 bg-(--soft)">
            <tr>
              {columns.map((name) => (
                <th key={name} scope="col" className="px-3 py-2 font-mono text-xs">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.slice(offset, end).map((row, i) => (
              <tr key={offset + i}>
                {row.map((value, j) => (
                  <td key={columns[j]} className="max-w-96 min-w-24 px-3 py-2 wrap-anywhere whitespace-pre-wrap">
                    {value ?? <i className="text-(--muted)">NULL</i>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollRegion>
      {rows.length > pageSize && (
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" disabled={offset === 0} onClick={() => setOffset(offset - pageSize)}>
            Previous
          </Button>
          <span aria-live="polite">
            {offset + 1}–{end} of {rows.length}
          </span>
          <Button variant="outline" disabled={end === rows.length} onClick={() => setOffset(end)}>
            Next
          </Button>
        </div>
      )}
    </section>
  );
}

function Query({
  sql,
  change,
  hash,
  filename,
  busy,
  run,
  children,
}: {
  sql: string;
  change: (text: string) => void;
  hash: string;
  filename: string;
  busy?: boolean;
  run?: () => void;
  children: ReactNode;
}) {
  const [share, setShare] = useState<{ hash: string; copied: boolean }>();
  async function copy() {
    const link = location.origin + location.pathname + hash;
    try {
      await navigator.clipboard.writeText(link);
      setShare({ hash, copied: true });
    } catch {
      setShare({ hash, copied: false });
    }
  }
  return (
    <>
      <label className="block space-y-1 text-sm font-medium">
        <span>SQL query</span>
        <Textarea
          readOnly={busy}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          className="min-h-48 font-mono text-sm font-normal"
          rows={9}
          value={sql}
          maxLength={sqlLimit}
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => {
            if (run && (e.ctrlKey || e.metaKey) && e.key === 'Enter') {
              e.preventDefault();
              run();
            }
          }}
        />
      </label>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        {children}
        <button className="tap-area source-link" onClick={copy}>
          Copy query link
        </button>
        <button
          className="tap-area source-link"
          onClick={() => download(filename, new Blob([sql], { type: 'text/plain' }))}
        >
          Download SQL
        </button>
      </div>
      {share?.hash === hash && share.copied ? (
        <p role="status">Query link copied.</p>
      ) : share?.hash === hash ? (
        <input
          className="w-full"
          readOnly
          value={location.origin + location.pathname + hash}
          onFocus={(e) => e.target.select()}
          aria-label="Query link"
        />
      ) : null}
    </>
  );
}

type State = SqlReply | 'running' | 'cancelled' | null;
function SampleEditor({ initial, active }: { initial?: string; active: boolean }) {
  const [sql, setSql] = useState(initial ?? examples[0].sql);
  const [state, setState] = useState<State>(null);
  const stop = useRef<(() => void) | null>(null);
  const busy = state === 'running';
  useEffect(
    () => () => {
      stop.current?.();
    },
    [],
  );
  useEffect(() => {
    if (!active && stop.current) {
      stop.current();
      setState('cancelled');
    }
  }, [active]);

  function change(text: string) {
    setSql(text);
    setState(null);
  }
  function run() {
    if (stop.current || !active) return;
    try {
      selectQuery(sql);
      const worker = new Worker('/archive-sql/archive-sql-worker.js', { type: 'module' });
      const finish = (reply: State) => {
        if (stop.current !== terminate) return;
        terminate();
        setState(reply);
      };
      const timer = setTimeout(() => finish({ error: 'Query stopped after 30 seconds. Try a smaller query.' }), 30000);
      function terminate() {
        clearTimeout(timer);
        worker.terminate();
        stop.current = null;
      }
      stop.current = terminate;
      worker.onmessage = (e: MessageEvent<SqlReply>) => finish(e.data);
      worker.onerror = (e) => {
        e.preventDefault();
        finish({ error: 'The SQL engine stopped. Check your connection or try a smaller query.' });
      };
      worker.onmessageerror = () => finish({ error: 'Couldn’t read the result. Try fewer columns.' });
      setState('running');
      worker.postMessage(sql);
    } catch (error) {
      stop.current?.();
      setState({ error: error instanceof Error ? error.message : 'Couldn’t start DuckDB.' });
    }
  }
  return (
    <div className="min-w-0 space-y-4">
      <div className={HEADLINE_PANEL + ' min-w-0 space-y-4 p-4 sm:p-5'}>
        <div>
          <h2 className="text-lg font-semibold">SQL on sample hunts</h2>
          <p className="mt-1 text-sm text-(--muted)">
            These 28 hunts are fictional. The archive’s individual hunt files aren’t available here yet. Queries run in
            this browser.
          </p>
          {initial !== undefined && <p className="mt-2 text-sm">Review this shared query before running it.</p>}
        </div>
        <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="min-w-0 space-y-3">
            <label className="block space-y-1 text-sm font-medium">
              <span>Example query</span>
              <NativeSelect
                disabled={busy}
                value={examples.find((e) => e.sql === sql)?.name ?? ''}
                onChange={(event) => {
                  const example = examples.find((e) => e.name === event.target.value);
                  if (example) change(example.sql);
                }}
              >
                <option value="" disabled>
                  Custom query
                </option>
                {examples.map((e) => (
                  <option key={e.name}>{e.name}</option>
                ))}
              </NativeSelect>
            </label>
            <Query sql={sql} change={change} hash={sqlHash(sql)} filename="mhct-sample-query.sql" busy={busy} run={run}>
              {busy ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    stop.current?.();
                    setState('cancelled');
                  }}
                >
                  Cancel
                </Button>
              ) : (
                <Button disabled={!sql.trim()} onClick={run}>
                  Run query
                </Button>
              )}
            </Query>
            <p className="text-xs text-(--muted)">
              Run one SELECT or WITH query with Ctrl or ⌘ + Enter. The first run downloads about 11 MB for DuckDB.
              Results are limited to 1,000 rows and 1 MiB of text. Queries stop after 30 seconds.
            </p>
            {busy && <p role="status">Running locally…</p>}
            {state === 'cancelled' && <p role="status">Query cancelled.</p>}
            {state && typeof state !== 'string' && 'error' in state && (
              <p role="alert" className="text-sm wrap-anywhere whitespace-pre-wrap text-destructive">
                {state.error}
              </p>
            )}
          </div>
          <Schema />
        </div>
      </div>
      {state && typeof state !== 'string' && 'result' in state && <Results result={state.result} />}
    </div>
  );
}

type Source = { archive: HuntArchive; draft: ArchiveDraft; onBack: () => void };

function describeDraft(archive: HuntArchive, draft: ArchiveDraft) {
  if ('places' in draft) {
    const { mouse, location, item } = draft.places;
    return {
      key: locationsHash(archive, { mouse, location, item }),
      label: 'Mouse loot',
      title: 'Mouse loot by location, all matching rows',
      filename: 'mhct-mouse-loot-' + mouse + '-' + (location ?? 'all') + '-' + (item ?? 'all') + '.sql',
      original: locationLootSql(archive, draft.places),
    };
  }
  const { trend, side } = draft;
  const comparison = side === 'comparison';
  const period = comparison && trend.compare ? trend.compare : trend.period;
  const query = comparison && trend.compareSetup ? { ...trend.query, setup: trend.compareSetup } : trend.query;
  const first = archive.coverage.months[period.start];
  const last = archive.coverage.months[period.end];
  return {
    key: trendHash(archive, { ...trend, chart: undefined }),
    label: 'Monthly drops',
    title:
      (comparison ? 'Comparison period' : 'Selected period') +
      ', ' +
      monthLabel(first) +
      (first !== last ? ' to ' + monthLabel(last) : ''),
    filename: 'mhct-trend-' + side + '-' + first.month + '-to-' + last.month + '.sql',
    original: trendSql(archive, query, first.month, last.month),
  };
}

function SnapshotEditor({ archive, draft, onBack, details }: Source & { details: ReturnType<typeof describeDraft> }) {
  const { original, title, filename } = details;
  const side = 'side' in draft ? draft.side : 'selected';
  const [edits, setEdits] = useState<Partial<Record<TrendDraft['side'], string>>>({ [side]: draft.sql });
  const sql = edits[side] ?? original;
  const changed = sql !== original;
  const edit = (text: string) => setEdits({ ...edits, [side]: text });
  return (
    <div className={HEADLINE_PANEL + ' min-w-0 space-y-4 p-4 sm:p-5'}>
      <div className="space-y-1 text-sm">
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="text-(--muted)">
          Snapshot <code className="text-xs wrap-anywhere">{archive.snapshot_id}</code>
        </p>
        <p>
          Run is disabled until this snapshot’s hunt files and views are verified for the browser. To run locally, load
          its <code>tables.sql</code>
          {'trend' in draft && (
            <>
              {' '}
              and <code>views.sql</code>
            </>
          )}{' '}
          in DuckDB first.
        </p>
        {changed && (
          <p role="status">This query differs from the original. Review the SQL before running it locally.</p>
        )}
      </div>
      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0 space-y-3">
          <Query sql={sql} change={edit} hash={archiveDraftHash(archive, { ...draft, sql })} filename={filename}>
            <Button disabled>Run query</Button>
            {changed && (
              <button className="tap-area source-link" onClick={() => edit(original)}>
                Restore original SQL
              </button>
            )}
          </Query>
          <button className="tap-area text-sm source-link" onClick={onBack}>
            Back to Explore
          </button>
        </div>
        <Schema />
      </div>
    </div>
  );
}

export default function SqlEditor({ initial, active, source }: { initial?: string; active: boolean; source?: Source }) {
  const [sampleFor, setSampleFor] = useState<ArchiveDraft>();
  const details = source && describeDraft(source.archive, source.draft);
  const draft = source?.draft;
  const sample = !source || sampleFor === draft;
  useLayoutEffect(() => {
    if (!active || !source) return;
    const { archive, draft } = source;
    const hash = sample ? '#snapshot=' + archive.snapshot_id : archiveDraftHash(archive, draft);
    if (hash !== window.location.hash) window.history.replaceState(window.history.state, '', hash);
  }, [active, source, sample]);
  return (
    <div className="space-y-4">
      {source && details && (
        <>
          <DirectoryFilters
            label="SQL data"
            value={sample ? 'sample' : 'archive'}
            options={[
              { value: 'archive', label: details.label },
              { value: 'sample', label: 'Sample hunts' },
            ]}
            onChange={(value) => setSampleFor(value === 'sample' ? draft : undefined)}
          />
          <div hidden={sample}>
            <SnapshotEditor key={details.key} {...source} details={details} />
          </div>
        </>
      )}
      <div hidden={!sample}>
        <SampleEditor initial={initial} active={active && sample} />
      </div>
    </div>
  );
}
