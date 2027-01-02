import { useEffect, useLayoutEffect, useState } from 'react';
import { ItemPicker } from '@/components/item-picker';
import { LoadFailed } from '@/components/load-failed';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/native-select';
import { clearExploreLink, lookupHash, trendHash, type LookupDraft, type LookupSelection } from '@/lib/archive-link';
import { setupSql } from '@/lib/archive-setup-sql';
import { lookup, type LookupRow } from '@/lib/archive-lookup';
import { MIN_SAMPLE } from '@/lib/attraction';
import { exportArchiveRows, type HuntArchive } from '@/lib/hunt-archive';
import type { Choices } from './explore';
import { formatRate } from './month-format';
import { useSetupChoices, type SetupOptions } from './trend-setups';

const count = new Intl.NumberFormat('en-US');
const qty = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 4 });
const size = 20;
type Props = {
  view: LookupSelection['view'];
  archive: HuntArchive;
  indexes: Choices;
  active: boolean;
  initial?: LookupSelection;
  loaded?: { options: SetupOptions; rows: LookupRow[] };
  onSql: (draft: LookupDraft) => void;
};

export function validLookup(archive: HuntArchive, query: LookupSelection, indexes: Choices, options: SetupOptions) {
  const choices = query.view === 'looter' ? indexes.item : indexes.mouse;
  return (
    choices.some((o) => o.value === String(query.target)) &&
    (query.location === undefined || indexes.location.some((o) => o.value === String(query.location))) &&
    (query.cheese === undefined || options.cheese.some((o) => o.value === String(query.cheese))) &&
    ((query.view === 'looter' && query.per !== 'hunt') || !!archive.encounters)
  );
}

export function SetupLookup({ view, archive, indexes, active, initial, loaded, onSql }: Props) {
  const item = view === 'looter';
  const { options, retry } = useSetupChoices(archive.snapshot_id, active, false, loaded?.options);
  const [value, setValue] = useState(String(initial?.target ?? ''));
  const [query, setQuery] = useState(initial);
  const [fetched, setRows] = useState<LookupRow[] | 'failed'>();
  const [attempt, repeat] = useState(0);
  const choices = item ? indexes.item : indexes.mouse.filter((o) => o.value !== 'all');
  const target = query?.target;
  const initialRows = initial?.target === target ? loaded?.rows : undefined;
  const rows = initialRows ?? fetched;
  const valid = !!(options && options !== 'failed' && query && validLookup(archive, query, indexes, options));
  useEffect(() => {
    if (target === undefined || !valid) return;
    if (initialRows) return;
    const controller = new AbortController();
    lookup(archive, view, target, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setRows(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setRows('failed');
      });
    return () => controller.abort();
  }, [target, valid, view, archive, attempt, initialRows]);
  function clear() {
    setQuery(undefined);
    setRows(undefined);
    clearExploreLink();
  }
  if (!item && !archive.encounters)
    return <p role="alert">This snapshot has no encounter counts. Choose another snapshot for attraction rates.</p>;
  if (options === 'failed') return <LoadFailed retry={retry}>Couldn’t load setup names.</LoadFailed>;
  if (!options) return <p role="status">Loading setup names…</p>;
  const filters = [
    { key: 'location', label: 'Location', options: indexes.location },
    { key: 'cheese', label: 'Cheese', options: options.cheese },
  ] as const;
  return (
    <div className="space-y-4">
      <p className="text-sm text-(--muted)">
        {item
          ? 'Find each setup that dropped an item in the full archive.'
          : 'Find each setup where this mouse appeared in the full archive, including missed catches.'}{' '}
        Each row combines all charms for one location, cheese and exact set of stage tags.
      </p>
      <div className="grid gap-3 md:grid-cols-3">
        <ItemPicker
          required
          label={item ? 'Loot item' : 'Mouse'}
          options={choices}
          value={value}
          onChange={(v) => {
            clear();
            setValue(v);
          }}
        />
        {query &&
          valid &&
          Array.isArray(rows) &&
          filters.map((f) => (
            <ItemPicker
              key={f.key}
              label={f.label}
              clearable
              placeholder={'Any ' + f.label.toLowerCase()}
              options={f.options}
              value={String(query[f.key] ?? '')}
              onChange={(v) => setQuery({ ...query, [f.key]: v ? Number(v) : undefined, page: 1 })}
            />
          ))}
      </div>
      {!query ? (
        <Button disabled={!value} onClick={() => setQuery({ view, target: Number(value) })}>
          {item ? 'Find loot' : 'Show attraction'}
        </Button>
      ) : !valid ? (
        <p role="alert">
          This selection is unavailable in the snapshot.{' '}
          <button
            className="source-link"
            onClick={() => {
              clear();
              setValue('');
            }}
          >
            Reset selection
          </button>
        </p>
      ) : rows === 'failed' ? (
        <LoadFailed
          retry={() => {
            setRows(undefined);
            repeat(attempt + 1);
          }}
        >
          Couldn’t verify setup counts for this snapshot.
        </LoadFailed>
      ) : !rows ? (
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={clear}>
            Cancel
          </Button>
          <p role="status">Loading all recorded setups…</p>
        </div>
      ) : (
        <Results
          onSql={onSql}
          archive={archive}
          active={active}
          rows={rows}
          query={query}
          change={setQuery}
          names={{ locations: indexes.location, cheese: options.cheese, stages: options.stages }}
        />
      )}
    </div>
  );
}

type ResultsProps = Pick<Props, 'archive' | 'active' | 'onSql'> & {
  rows: LookupRow[];
  query: LookupSelection;
  change: (q: LookupSelection) => void;
  names: Record<'locations' | 'cheese' | 'stages', Choices['item']>;
};

function Results({ archive, active, rows, query, change, names, onSql }: ResultsProps) {
  const { view, target, location, cheese, per } = query;
  const item = view === 'looter';
  const { query: sql, definition } = setupSql(archive, query);
  const base = (r: LookupRow) => (per === 'hunt' ? r.hunts! : r.denominator);
  const matches = rows
    .filter((r) => (location === undefined || r.location === location) && (cheese === undefined || r.cheese === cheese))
    .sort(
      (a, b) =>
        base(b) - base(a) ||
        b.numerator - a.numerator ||
        a.location - b.location ||
        a.cheese - b.cheese ||
        a.stages.join(',').localeCompare(b.stages.join(','), 'en'),
    );
  const pages = Math.max(1, Math.ceil(matches.length / size));
  const page = Math.min(query.page ?? 1, pages);
  const start = (page - 1) * size;
  const name = (kind: keyof typeof names, id: number) =>
    names[kind].find((o) => Number(o.value) === id)?.name ?? 'MHCT ' + id;
  useLayoutEffect(() => {
    if (!active) return;
    const hash = lookupHash(archive, { ...query, page: page === 1 ? undefined : page });
    if (hash !== window.location.hash) window.history.replaceState(window.history.state, '', hash);
  }, [query, archive, page, active]);
  function download(format: 'csv' | 'json') {
    const data = matches.map((r) => ({
      snapshot_id: archive.snapshot_id,
      method_version: archive.method_version,
      mhct_location_id: r.location,
      mhct_cheese_id: r.cheese,
      mhct_stage_ids: r.stages.join('|') || '-',
      hunts: r.hunts ?? null,
      ...(item
        ? {
            mhct_loot_id: target,
            catches: r.denominator,
            drop_hunts: r.numerator,
            total_quantity: r.secondary,
            first_seen: r.first!,
            last_seen: r.last!,
            per: per ?? 'catch',
            drop_rate_pct: (100 * r.numerator) / base(r),
            quantity_per_unit: r.secondary / base(r),
          }
        : {
            mhct_mouse_id: target,
            attracted_hunts: r.denominator,
            encounters: r.numerator,
            catches: r.secondary,
            attraction_pct: (100 * r.numerator) / r.denominator,
            catch_pct: (100 * r.secondary) / r.numerator,
          }),
    }));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(
      new Blob([exportArchiveRows(data, format)], { type: format === 'csv' ? 'text/csv' : 'application/json' }),
    );
    a.download = 'mhct-' + view + '-' + target + '.' + format;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  return (
    <div className="space-y-3 text-sm">
      {item && archive.encounters && (
        <NativeSelect
          aria-label="Rate basis"
          value={per ?? 'catch'}
          onChange={(e) => change({ ...query, per: e.target.value === 'hunt' ? 'hunt' : 'catch', page: 1 })}
        >
          <option value="catch">Per catch</option>
          <option value="hunt">Per hunt</option>
        </NativeSelect>
      )}
      <p className="text-(--muted)">
        {item
          ? per === 'hunt'
            ? 'Catches with the item divided by all recorded hunts, including recorded misses. Loot from unsuccessful hunts is excluded. Gaps in failed attraction records can raise this rate.'
            : 'Catches with the item divided by all successful catches, including those with no drop.'
          : 'Attraction counts encounters out of hunts that attracted any mouse. Catch rate counts catches out of this mouse’s encounters.'}{' '}
        The largest samples appear first.
      </p>
      {!matches.length ? (
        <p role="status">No recorded {item ? 'drops' : 'encounters'} for this selection.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p role="status">
              {start + 1}–{Math.min(start + size, matches.length)} of {count.format(matches.length)} setups
            </p>
            {pages > 1 && (
              <div className="flex gap-2">
                {[-1, 1].map((step) => (
                  <Button
                    key={step}
                    variant="outline"
                    disabled={page + step < 1 || page + step > pages}
                    onClick={() => change({ ...query, page: page + step })}
                  >
                    {step === 1 ? 'Next' : 'Previous'}
                  </Button>
                ))}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-3">
              Download all matches{' '}
              {(['csv', 'json'] as const).map((f) => (
                <button key={f} className="tap-area source-link" onClick={() => download(f)}>
                  {f.toUpperCase()}
                </button>
              ))}
              <a
                className="tap-area source-link"
                download={'mhct-' + view + '-' + target + '.sql'}
                href={'data:text/plain;charset=utf-8,' + encodeURIComponent(definition + sql)}
              >
                DuckDB SQL
              </a>
              <Button
                variant="outline"
                onClick={() => onSql({ lookup: { ...query, page: page === 1 ? undefined : page }, rows })}
              >
                Open in SQL editor
              </Button>
            </div>
          </div>
          <ul className="divide-y divide-(--line)" aria-label="Recorded setups">
            {matches.slice(start, start + size).map((r) => {
              const label = name('locations', r.location);
              const setup = { cheese: r.cheese, stages: r.stages, charm: 'any' as const };
              return (
                <li
                  className="grid items-center gap-2 py-3 wrap-anywhere tabular-nums sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr]"
                  key={[r.location, r.cheese, ...r.stages].join('/')}
                >
                  <div>
                    <strong>
                      {label} · {name('cheese', r.cheese)}
                    </strong>
                    <p className="text-(--muted)">
                      {r.stages.map((id) => name('stages', id)).join(', ') || 'No stage tags'}
                    </p>
                  </div>
                  <div>
                    <strong>
                      {formatRate((100 * r.numerator) / base(r))} {item ? 'drop rate' : 'attraction'}
                    </strong>
                    <p>
                      {count.format(r.numerator)} of {count.format(base(r))}{' '}
                      {item ? (per === 'hunt' ? 'hunts' : 'catches') : 'attracted hunts'}
                    </p>
                    {(base(r) < MIN_SAMPLE || (!item && r.numerator < MIN_SAMPLE)) && <small>Small sample</small>}
                  </div>
                  {item ? (
                    <div>
                      {count.format(r.secondary)} total · {qty.format(r.secondary / base(r))} per {per ?? 'catch'}
                      <p className="text-xs text-(--muted)">
                        {r.first} to {r.last}
                      </p>
                      <a
                        className="tap-area source-link"
                        href={trendHash(archive, {
                          query: { mouse: 'all', item: target, location: r.location, setup },
                          period: { start: 0, end: archive.coverage.months.length - 1 },
                        })}
                      >
                        Monthly drops per catch
                      </a>
                    </div>
                  ) : (
                    <div>
                      <strong>{formatRate((100 * r.secondary) / r.numerator)} catch rate</strong>
                      <p>
                        {count.format(r.secondary)} of {count.format(r.numerator)} encounters
                      </p>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
