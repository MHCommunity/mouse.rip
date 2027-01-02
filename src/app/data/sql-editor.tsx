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
import type { LocalArchive } from '@/lib/archive-folder';
import { ArchiveFolder, YearRange } from './archive-folder';
import { monthLabel } from './month-format';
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
  definition,
  busy,
  run,
  children,
}: {
  sql: string;
  change: (text: string) => void;
  hash?: string;
  filename: string;
  definition?: string;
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
        {hash && (
          <button className="tap-area source-link" onClick={copy}>
            Copy query link
          </button>
        )}
        <button
          className="tap-area source-link"
          onClick={() => download(filename, new Blob([definition ?? '', sql], { type: 'text/plain' }))}
        >
          Download SQL
        </button>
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

const totals = {
  name: 'Hunts, loot and stage counts',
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
  filename,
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
  filename?: string;
  setup?: LookupDraft;
  actions?: (change: (sql: string) => void) => ReactNode;
}) {
  // Undefined selects the sample. A failed or pending folder selection must never run against it.
  const [local, setLocal] = useState<LocalArchive | null | undefined>(remote?.hunt_files ? null : undefined);
  const [transferMiB, setTransferMiB] = useState(transferLimits[0]);
  const [range, setRange] = useState<[number, number]>();
  const start = range?.[0] ?? period?.[0] ?? Number(local?.first.slice(0, 4));
  const end = range?.[1] ?? period?.[1] ?? Number(local?.last.slice(0, 4));
  const files = local?.files.filter((f) => f.year === null || (f.year >= start && f.year <= end));
  const options = local === undefined ? examples : local?.remote ? [totals, ...archiveExamples] : archiveExamples;
  const timeoutSeconds = local ? 90 : 30;
  const summary = setup && remote && setupSql(remote, setup.lookup);
  const countsOnly = sql === summary?.query;
  const ready = countsOnly || !!local || ((!pinned || !!setup) && local === undefined);
  const prefix = setup
    ? 'mhct-' + setup.lookup.view + '-' + setup.lookup.target
    : local
      ? 'mhct-' + local.id + '-' + start + '-' + end
      : 'mhct-sample';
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
      worker.onmessage = (e: MessageEvent<SqlReply>) => finish(e.data);
      worker.onerror = (e) => {
        e.preventDefault();
        finish({ error: 'The SQL engine stopped. Check your connection or try a smaller query.' });
      };
      worker.onmessageerror = () => finish({ error: 'Couldn’t read the result. Try fewer columns.' });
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
        <div>
          <h2 className="text-lg font-semibold">
            {title ??
              (local === undefined
                ? 'SQL on sample hunts'
                : local?.remote || (!local && remote?.hunt_files)
                  ? 'SQL on archive hunts'
                  : 'SQL on local hunts')}
          </h2>
          {!pinned && local === undefined && (
            <p className="mt-1 text-sm text-(--muted)">These 28 hunts are fictional.</p>
          )}
          {children}
        </div>
        {!countsOnly && (
          <ArchiveFolder
            remote={remote}
            archive={local}
            pinned={pinned}
            disabled={busy}
            change={(next) => {
              if (!pinned && next !== null) {
                const index = (next ? examples : archiveExamples).findIndex((item) => item.sql === sql);
                if (!next && sql === totals.sql) setSql(examples[0].sql);
                else if (index >= 0) setSql((next ? archiveExamples : examples)[index].sql);
              }
              setLocal(next);
              setRange(undefined);
              setState(null);
            }}
          />
        )}
        {!countsOnly && local && files && (
          <>
            <div className="flex flex-wrap gap-3 text-sm">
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
                  Parquet limit per query
                  <NativeSelect
                    disabled={busy}
                    value={transferMiB}
                    onChange={(e) => {
                      setTransferMiB(Number(e.target.value));
                      setState(null);
                    }}
                  >
                    {transferLimits.map((n) => (
                      <option key={n} value={n}>
                        {n} MiB
                      </option>
                    ))}
                  </NativeSelect>
                </label>
              )}
            </div>
            <p className="text-sm">
              {files
                .filter((f) => f.table === 'hunts')
                .reduce((n, f) => n + f.rows, 0)
                .toLocaleString('en-US')}{' '}
              selected hunts. Up to {Math.ceil(files.reduce((n, f) => n + f.data.size, 0) / 1048576)} MiB across{' '}
              {files.length} files.{' '}
              {local.remote &&
                'DuckDB reads selected file ranges as needed. SQL stays in this browser. The limit applies to Parquet data, including file metadata.'}
            </p>
          </>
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
                    if (example) change(example.sql);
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
              definition={summary?.definition}
              filename={filename ?? prefix + '-query.sql'}
              busy={busy}
              run={run}
            >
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
                <Button disabled={!ready || !sql.trim()} onClick={run}>
                  Run query
                </Button>
              )}
            </Query>
            {!busy && actions?.(change)}
            <p className="text-xs text-(--muted)">
              Run one SELECT or WITH query with Ctrl or ⌘ + Enter. The first run downloads about 11 MB for DuckDB.
              Results are limited to 1,000 rows and 1 MiB of text. Queries stop after {timeoutSeconds} seconds.
            </p>
            {busy && <p role="status">Running locally…</p>}
            {state === 'cancelled' && <p role="status">Query cancelled.</p>}
            {state && typeof state !== 'string' && 'error' in state && (
              <p role="alert" className="text-sm wrap-anywhere whitespace-pre-wrap text-destructive">
                {/out of memory|memory limit/i.test(state.error)
                  ? 'This query ran out of browser memory. Try a shorter date range, filter before joining tables, or download the SQL for desktop DuckDB.'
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
      {initial !== undefined && <p className="mt-2 text-sm">Review this shared query before running it.</p>}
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
      title: loot ? 'All-time looter, per ' + (lookup.per ?? 'catch') : 'Attraction by cheese, all matching setups',
      filename: 'mhct-' + lookup.view + '-' + lookup.target + '.sql',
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
      title: name + ', season and monthly drops',
      filename: 'mhct-' + event.event + '-' + event.location + '-' + event.item + '.sql',
      period: [
        Math.max(year(archive.coverage.first_hunt), Math.min(...seasons.map((s) => year(s.start)))),
        Math.min(year(archive.coverage.last_hunt), Math.max(...seasons.map((s) => year(s.end)))),
      ] as const,
      original: eventLootSql(archive, event),
    };
  }
  if ('equipment' in draft) {
    const { equipment, index } = draft;
    const { mouse, location, from, through } = equipment;
    return {
      key: equipmentHash(archive, equipment),
      label: 'Equipment comparison',
      title: 'Equipment comparison, ' + from + ' through ' + through + ' UTC',
      filename: 'mhct-equipment-' + mouse + '-' + location + '.sql',
      period: [Number(from.slice(0, 4)), Number(through.slice(0, 4))] as const,
      original: equipmentSql(archive, index, equipment),
    };
  }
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
  const { original, title, filename } = details;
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
      filename={filename}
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
      <p className="text-sm wrap-anywhere">
        Use snapshot <code>{archive.snapshot_id}</code> to run this query.
      </p>
      {'lookup' in draft && (
        <p className="text-sm">
          <code>setup_counts</code> contains all recorded setups with{' '}
          {draft.lookup.view === 'looter' ? 'drops of MHCT item' : 'encounters of MHCT mouse'} {draft.lookup.target}.
          Change the target in Explore. The SQL download rebuilds these counts from hunts.
          {!changed
            ? ' This query needs no hunt files.'
            : !archive.hunt_files
              ? ' Open a matching folder to join hunt tables.'
              : ''}
        </p>
      )}
      {changed && <p role="status">This query differs from the original. Review the SQL before running it locally.</p>}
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
