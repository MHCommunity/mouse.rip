import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { DirectoryFilters } from '@/components/field-guide/directory-filters';
import {
  archiveDraftHash,
  equipmentHash,
  lookupHash,
  type LookupDraft,
  eventHash,
  trendHash,
  locationsHash,
  type ArchiveDraft,
  type TrendDraft,
} from '@/lib/archive-link';
import { transferLimits } from '@/lib/archive-ranges';
import { setupSql } from '@/lib/archive-setup-sql';
import { setupData, setupColumns } from '@/lib/archive-setup-data';
import { eventLootSql, selectedEvent } from '@/lib/archive-events';
import { equipmentSql } from '@/lib/archive-equipment';
import { locationLootSql } from '@/lib/archive-locations';
import { trendSql } from '@/lib/archive-trend';
import type { HuntArchive } from '@/lib/hunt-archive';
import { huntYears, type LocalArchive } from '@/lib/archive-folder';
import { ArchiveFolder, YearRange } from './archive-folder';
import { monthLabel } from './month-format';
import styles from './sql-editor.module.css';
import { HEADLINE_PANEL } from '@/components/panel';
import { Button } from '@/components/ui/button';
import { ScrollRegion } from '@/components/wide-table';
import { Textarea } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import schema from '@/data/archive-schema.json';
import {
  archiveExamples,
  examples,
  previewText,
  selectQuery,
  sqlHash,
  sqlLimit,
  type Preview,
  type SqlMessage,
  type SqlProgress,
  type SqlReply,
} from '@/lib/archive-sql';

function download(name: string, content: Blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(content);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function Schema({ setup, hasHunts }: { setup?: LookupDraft; hasHunts: boolean }) {
  const tables = setup
    ? [
        { name: 'setup_counts', view: true, columns: setupColumns(setup.lookup.view === 'looter') },
        ...(hasHunts ? schema : []),
      ]
    : schema;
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
        {tables.map((table) => (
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
function Results({ result, prefix }: { result: Preview; prefix: string }) {
  const [offset, setOffset] = useState(0);
  const { columns, rows, truncated } = result;
  const end = Math.min(rows.length, offset + pageSize);
  function save(format: 'json' | 'csv' | 'parquet') {
    const file =
      format === 'parquet'
        ? new Blob([result.parquet], { type: 'application/vnd.apache.parquet' })
        : new Blob([previewText(result, format)], { type: format === 'csv' ? 'text/csv' : 'application/json' });
    download(prefix + '-' + (truncated ? 'preview' : 'results') + '.' + format, file);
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
        {truncated ? 'Downloads stop at 1,000 rows. ' : ''}JSON converts non-null values to text.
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
  busy,
  run,
  children,
}: {
  sql: string;
  change: (text: string) => void;
  hash?: string;
  busy?: boolean;
  run?: () => void;
  children: ReactNode;
}) {
  const [share, setShare] = useState<{ hash: string; copied: boolean }>();
  async function copy() {
    if (!hash) return;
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
        <span className="sr-only">SQL query</span>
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
      <div className="flex flex-wrap items-end gap-x-1.5 gap-y-3 text-sm sm:gap-x-3">
        {children}
        {hash && (
          <button className="tap-area min-h-11 source-link" onClick={copy}>
            Copy query link
          </button>
        )}
      </div>
      {hash && share?.hash === hash && share.copied ? (
        <p role="status">Query link copied.</p>
      ) : hash && share?.hash === hash ? (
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

const stages = { engine: 'Starting DuckDB', files: 'Opening archive files', query: 'Running query' };
const starting: SqlProgress = { stage: 'engine', opened: 0, files: 0, bytes: 0 };
function QueryProgress({
  progress,
  timeoutSeconds,
  transferMiB,
}: {
  progress: SqlProgress;
  timeoutSeconds: number;
  transferMiB: number;
}) {
  const id = useId();
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 250);
    return () => clearInterval(timer);
  }, []);
  const { stage, opened, files, bytes } = progress;
  const counting = stage === 'files';
  return (
    <div className="space-y-2 text-sm">
      <div className="flex justify-between gap-3">
        {/* Only the stage is announced. The counts change too often to read aloud. */}
        <p id={id} role="status" className="font-medium">
          {stages[stage]}
        </p>
        {counting && (
          <span className="tabular-nums">
            {opened} of {files}
          </span>
        )}
      </div>
      <div
        role="progressbar"
        aria-labelledby={id}
        aria-valuemax={counting ? files : undefined}
        aria-valuenow={counting ? opened : undefined}
        className={styles.track}
      >
        <div
          className={counting ? styles.bar : styles.moving}
          style={counting ? { width: (100 * opened) / files + '%' } : undefined}
        />
      </div>
      <div className="flex justify-between gap-x-3 text-(--muted) tabular-nums max-[411px]:flex-col">
        <span>
          {seconds} sec ({timeoutSeconds} max)
        </span>
        {bytes > 0 && (
          <span>
            {Math.ceil(bytes / 1024 ** 2)} MiB downloaded ({transferMiB} max)
          </span>
        )}
      </div>
    </div>
  );
}

const totals: (typeof examples)[number] = {
  name: 'Table row counts',
  sql: `SELECT (SELECT count(*) FROM hunts) AS hunts,
       (SELECT count(*) FROM hunt_loot) AS loot_rows,
       (SELECT count(*) FROM hunt_stage) AS stage_rows;`,
};
type State = SqlReply | 'running' | 'cancelled' | null;
function QueryRunner({
  active,
  sql,
  setSql,
  remote,
  period,
  pinned,
  title,
  children,
  hash,
  setup,
  actions,
}: {
  active: boolean;
  sql: string;
  setSql: (sql: string) => void;
  remote?: HuntArchive;
  period?: readonly [number, number];
  pinned?: string;
  title?: string;
  children?: ReactNode;
  hash?: string;
  setup?: LookupDraft;
  actions?: (change: (sql: string) => void) => ReactNode;
}) {
  // Undefined selects the sample. A failed or pending folder selection must never run against it.
  const [local, setLocal] = useState<LocalArchive | null | undefined>(remote?.hunt_files ? null : undefined);
  const [transferMiB, setTransferMiB] = useState(transferLimits[0]);
  const [range, setRange] = useState<[number, number]>();
  // Set by the chosen example and kept while its SQL is edited. Years picked by hand take priority.
  const [recent, setRecent] = useState(() => examples.some((e) => e.recent && e.sql === sql));
  const first = Number(local?.first.slice(0, 4));
  const last = Number(local?.last.slice(0, 4));
  const start = range?.[0] ?? period?.[0] ?? (recent ? (huntYears(local?.files ?? []).at(-2) ?? first) : first);
  const end = range?.[1] ?? period?.[1] ?? last;
  const files = local?.files.filter((f) => f.year === null || (f.year >= start && f.year <= end));
  const options = local === undefined ? examples : local?.remote ? [totals, ...archiveExamples] : archiveExamples;
  const timeoutSeconds = local ? 180 : 30;
  const summary = setup && remote && setupSql(remote, setup.lookup);
  const countsOnly = sql === summary?.query;
  const ready = countsOnly || !!local || ((!pinned || !!setup) && local === undefined);
  const prefix = setup
    ? 'mhct-' + setup.lookup.view + '-' + setup.lookup.target
    : local
      ? 'mhct-' + local.id + '-' + start + '-' + end
      : 'mhct-sample';
  const [state, setState] = useState<State>(null);
  const [progress, setProgress] = useState<SqlProgress>(starting);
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
    if (stop.current || !active || !ready) return;
    try {
      selectQuery(sql);
      const worker = new Worker('/archive-sql/archive-sql-worker.js', { type: 'module' });
      const finish = (reply: State) => {
        if (stop.current !== terminate) return;
        terminate();
        setState(reply);
      };
      const timer = setTimeout(
        () => finish({ error: 'Query stopped after ' + timeoutSeconds + ' seconds. Try a smaller query.' }),
        timeoutSeconds * 1000,
      );
      function terminate() {
        clearTimeout(timer);
        worker.terminate();
        stop.current = null;
      }
      stop.current = terminate;
      worker.onmessage = ({ data }: MessageEvent<SqlMessage>) => {
        if (!('progress' in data)) finish(data);
        else if (stop.current === terminate) setProgress(data.progress);
      };
      worker.onerror = (e) => {
        e.preventDefault();
        finish({ error: 'DuckDB stopped. Check your connection or try a smaller query.' });
      };
      worker.onmessageerror = () => finish({ error: 'Couldn’t read the result. Try fewer columns.' });
      setProgress(starting);
      setState('running');
      // The original setup query needs no Parquet reads. Edits can join the hunt tables.
      worker.postMessage({
        sql,
        transferMiB,
        files: countsOnly ? undefined : files,
        setup: setup && setupData(setup.lookup.view === 'looter', setup.rows),
      });
    } catch (error) {
      stop.current?.();
      setState({ error: error instanceof Error ? error.message : 'Couldn’t start DuckDB.' });
    }
  }
  return (
    <div className="min-w-0 space-y-4">
      <div className={HEADLINE_PANEL + ' min-w-0 space-y-4 p-4 sm:p-5'}>
        {title && <h2 className="text-lg font-semibold">{title}</h2>}
        {!pinned && local === undefined && <h2 className="font-semibold">28 fictional hunts</h2>}
        {local && !local.remote && <p className="font-semibold">Local hunts</p>}
        {children}
        {!countsOnly && (
          <ArchiveFolder
            remote={remote}
            archive={local}
            pinned={pinned}
            disabled={busy}
            change={(next) => {
              if (!pinned && next !== null) {
                const index = (next ? examples : archiveExamples).findIndex((item) => item.sql === sql);
                if (!next && sql === totals.sql) {
                  setSql(examples[0].sql);
                  setRecent(!!examples[0].recent);
                } else if (index >= 0) setSql((next ? archiveExamples : examples)[index].sql);
              }
              setLocal(next);
              setRange(undefined);
              setState(null);
            }}
          />
        )}
        <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="min-w-0 space-y-3">
            {!pinned && (
              <label className="block space-y-1 text-sm font-medium">
                <span>Example query</span>
                <NativeSelect
                  disabled={busy}
                  value={options.find((e) => e.sql === sql)?.name ?? ''}
                  onChange={(event) => {
                    const example = options.find((e) => e.name === event.target.value);
                    if (!example) return;
                    change(example.sql);
                    setRecent(!!example.recent);
                  }}
                >
                  <option value="" disabled>
                    Custom query
                  </option>
                  {options.map((e) => (
                    <option key={e.name}>{e.name}</option>
                  ))}
                </NativeSelect>
              </label>
            )}
            <Query
              sql={sql}
              change={change}
              hash={pinned ? hash : local === undefined ? sqlHash(sql) : undefined}
              busy={busy}
              run={run}
            >
              {busy ? (
                <Button
                  variant="outline"
                  className="max-[411px]:w-full max-sm:px-3"
                  onClick={() => {
                    stop.current?.();
                    setState('cancelled');
                  }}
                >
                  Cancel
                </Button>
              ) : (
                <Button
                  className="max-[411px]:w-full max-sm:px-3"
                  disabled={!ready || !sql.trim()}
                  onClick={run}
                  aria-keyshortcuts="Control+Enter Meta+Enter"
                  title="Ctrl+Enter or ⌘+Enter"
                >
                  Run query
                </Button>
              )}
              {!countsOnly && local && (
                <div className="flex flex-wrap gap-x-1.5 gap-y-3 sm:gap-x-3">
                  {!pinned && (
                    <YearRange
                      archive={local}
                      start={start}
                      end={end}
                      disabled={busy}
                      change={(from, to) => {
                        setRange([from, to]);
                        setState(null);
                      }}
                    />
                  )}
                  {local.remote && (
                    <label>
                      MiB limit<span className="max-sm:sr-only"> per query</span>
                      <NativeSelect
                        className="max-sm:pr-7 max-sm:pl-2"
                        disabled={busy}
                        value={transferMiB}
                        onChange={(e) => {
                          setTransferMiB(Number(e.target.value));
                          setState(null);
                        }}
                      >
                        {transferLimits.map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </NativeSelect>
                    </label>
                  )}
                </div>
              )}
            </Query>
            {!busy && actions?.(change)}
            {busy && <QueryProgress progress={progress} timeoutSeconds={timeoutSeconds} transferMiB={transferMiB} />}
            {state === 'cancelled' && <p role="status">Query cancelled.</p>}
            {state && typeof state !== 'string' && 'error' in state && (
              <p role="alert" className="text-sm wrap-anywhere whitespace-pre-wrap text-destructive">
                {/out of memory|memory limit/i.test(state.error)
                  ? 'DuckDB ran out of browser memory. Try fewer years or filter before joins.'
                  : state.error}
              </p>
            )}
          </div>
          <Schema setup={setup} hasHunts={!!local && !countsOnly} />
        </div>
      </div>
      {state && typeof state !== 'string' && 'result' in state && <Results result={state.result} prefix={prefix} />}
    </div>
  );
}

function StandaloneEditor({ initial, active, remote }: { remote?: HuntArchive; initial?: string; active: boolean }) {
  const [sql, setSql] = useState(initial ?? (remote?.hunt_files ? totals.sql : examples[0].sql));
  return (
    <QueryRunner remote={remote} active={active} sql={sql} setSql={setSql}>
      {initial !== undefined && sql === initial && (
        <p className="text-sm">Review this shared query before running it.</p>
      )}
    </QueryRunner>
  );
}

type Source = { archive: HuntArchive; draft: ArchiveDraft; onBack: () => void };

function describeDraft(archive: HuntArchive, draft: ArchiveDraft) {
  if ('lookup' in draft) {
    const { lookup } = draft;
    const loot = lookup.view === 'looter';
    return {
      key: lookupHash(archive, lookup),
      label: loot ? 'All-time looter' : 'Attraction by cheese',
      title: loot ? 'Drops per ' + (lookup.per ?? 'catch') : 'All matching setups',
      original: setupSql(archive, lookup).query,
    };
  }
  if ('event' in draft) {
    const { event } = draft;
    const { name, seasons } = selectedEvent(archive, event)!;
    const year = (date: string) => Number(date.slice(0, 4));
    return {
      key: eventHash(archive, event),
      label: 'Event loot',
      title: name,
      period: [
        Math.max(year(archive.coverage.first_hunt), Math.min(...seasons.map((s) => year(s.start)))),
        Math.min(year(archive.coverage.last_hunt), Math.max(...seasons.map((s) => year(s.end)))),
      ] as const,
      original: eventLootSql(archive, event),
    };
  }
  if ('equipment' in draft) {
    const { equipment, index } = draft;
    const { from, through } = equipment;
    return {
      key: equipmentHash(archive, equipment),
      label: 'Equipment comparison',
      title: from + ' to ' + through + ' UTC',
      period: [Number(from.slice(0, 4)), Number(through.slice(0, 4))] as const,
      original: equipmentSql(archive, index, equipment),
    };
  }
  if ('places' in draft) {
    const { mouse, location, item } = draft.places;
    return {
      key: locationsHash(archive, { mouse, location, item }),
      label: 'Mouse loot',
      title: 'All matching locations',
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
    period: [Number(first.month.slice(0, 4)), Number(last.month.slice(0, 4))] as const,
    original: trendSql(archive, query, first.month, last.month),
  };
}

function SnapshotEditor({
  archive,
  draft,
  onBack,
  details,
  active,
}: Source & { active: boolean; details: ReturnType<typeof describeDraft> }) {
  const { original, title } = details;
  const side = 'side' in draft ? draft.side : 'selected';
  const [edits, setEdits] = useState<Partial<Record<TrendDraft['side'], string>>>({ [side]: draft.sql });
  const sql = edits[side] ?? original;
  const changed = sql !== original;
  const edit = (text: string) => setEdits({ ...edits, [side]: text });
  return (
    <QueryRunner
      key={side}
      setup={'lookup' in draft ? draft : undefined}
      remote={archive}
      period={changed ? undefined : details.period}
      pinned={archive.snapshot_id}
      title={title}
      active={active}
      sql={sql}
      setSql={edit}
      hash={archiveDraftHash(archive, { ...draft, sql })}
      actions={(restore) => (
        <div className="flex flex-wrap gap-4 text-sm">
          {changed && (
            <button className="tap-area source-link" onClick={() => restore(original)}>
              Restore original SQL
            </button>
          )}
          <button className="tap-area source-link" onClick={onBack}>
            Back to Explore
          </button>
        </div>
      )}
    >
      {'lookup' in draft && (
        <p className="text-sm">
          <code>setup_counts</code> covers {draft.lookup.view === 'looter' ? 'MHCT item' : 'MHCT mouse'}{' '}
          {draft.lookup.target}.{changed && !archive.hunt_files && ' Open a matching folder to join hunt tables.'}
        </p>
      )}
      {changed && sql === draft.sql && <p role="status">Review this shared query before running it.</p>}
    </QueryRunner>
  );
}

export default function SqlEditor({
  initial,
  active,
  source,
  archive,
}: {
  archive?: HuntArchive;
  initial?: string;
  active: boolean;
  source?: Source;
}) {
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
            <SnapshotEditor active={active && !sample} key={details.key} {...source} details={details} />
          </div>
        </>
      )}
      <div hidden={!sample}>
        <StandaloneEditor remote={source ? undefined : archive} initial={initial} active={active && sample} />
      </div>
    </div>
  );
}
