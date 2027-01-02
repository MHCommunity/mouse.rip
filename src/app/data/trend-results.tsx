import { useLayoutEffect, useState } from 'react';
import { DirectoryFilters } from '@/components/field-guide/directory-filters';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/native-select';
import { trendHash, type Period, type TrendDraft, type TrendSelection } from '@/lib/archive-link';
import {
  charmToken,
  exportTrend,
  trendSql,
  summarizeTrend,
  type LootMonth,
  type LootSelection,
  type MouseSetup,
} from '@/lib/archive-trend';
import { MIN_SAMPLE } from '@/lib/attraction';
import type { HuntArchive } from '@/lib/hunt-archive';
import { HistoryChart } from './history-chart';
import { formatRate, monthLabel } from './month-format';

const number = new Intl.NumberFormat('en-US');
const units = (n: number, unit: string, plural = unit + 's') => number.format(n) + ' ' + (n === 1 ? unit : plural);
const sample = (n: number) => n > 0 && n < MIN_SAMPLE;
const slice = (rows: LootMonth[], period: Period) => rows.slice(period.start, period.end + 1);

type Trend = { rows: LootMonth[]; query: LootSelection; archive: HuntArchive };

function TrendDownloads({ archive, query, rows }: Trend) {
  const first = rows[0].month;
  const last = rows[rows.length - 1].month;
  const suffix = query.setup ? '-' + query.setup.cheese + '-' + (query.setup.stages.join('_') || 'none') : '';
  const charm = query.mouse === 'all' && query.setup ? '-charm-' + charmToken(query.setup.charm) : '';
  const filename = `mhct-drops-${query.mouse}-${query.location}-${query.item}${suffix}${charm}-${first}-to-${last}`;
  const sql = trendSql(archive, query, first, last);
  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span>Download all months in this period</span>
        {(['csv', 'json'] as const).map((format) => (
          <a
            key={format}
            className="tap-area source-link"
            download={filename + '.' + format}
            href={`data:${format === 'csv' ? 'text/csv' : 'application/json'};charset=utf-8,${encodeURIComponent(exportTrend(archive, query, rows, format))}`}
          >
            {format.toUpperCase()}
          </a>
        ))}
      </div>
      <details>
        <summary className="cursor-pointer font-medium text-(--link)">DuckDB SQL for this period</summary>
        <p className="my-2 text-(--muted)">
          This chart uses monthly totals. To run this query locally, you’ll need the hunts and loot views from the same
          snapshot. Individual hunt downloads aren’t available here yet.
        </p>
        <a
          className="source-link"
          download={filename + '.sql'}
          href={'data:text/plain;charset=utf-8,' + encodeURIComponent(sql)}
        >
          Download SQL
        </a>
        <textarea
          aria-label="DuckDB SQL"
          className="mt-3 block h-72 w-full rounded-lg bg-(--wash) p-3 font-mono text-xs"
          readOnly
          wrap="off"
          value={sql}
        />
      </details>
    </div>
  );
}

function Summary({
  title,
  label,
  archive,
  query,
  rows,
  period,
  onChange,
  onSql,
}: Trend & {
  onSql: () => void;
  title: string;
  label?: string;
  period: Period;
  onChange: (value: Period) => void;
}) {
  const selected = slice(rows, period);
  const { catches, drops, quantity, likelihood, perCatch, observed } = summarizeTrend(selected);
  const missing = selected.filter((m) => m.coverage === 'missing').length;
  const partial = selected.filter((m) => m.coverage === 'partial').length;
  return (
    <fieldset className="min-w-0 space-y-3 rounded-xl bg-(--soft) p-4">
      <legend className="sr-only">{title}</legend>
      <h3 className="font-semibold text-(--heading)">{title}</h3>
      {label && <p className="text-sm font-medium wrap-anywhere">{label}</p>}
      <div className="grid gap-2 min-[460px]:grid-cols-2">
        {(['start', 'end'] as const).map((key) => (
          <label className="min-w-0 space-y-1 text-sm" key={key}>
            <span>{key === 'start' ? 'From' : 'Through'}</span>
            <NativeSelect
              value={period[key]}
              onChange={(e) => {
                const i = Number(e.target.value);
                onChange(
                  key === 'start'
                    ? { start: i, end: Math.max(i, period.end) }
                    : { start: Math.min(i, period.start), end: i },
                );
              }}
            >
              {rows.map((m, i) => (
                <option value={i} key={m.month}>
                  {monthLabel(m)}
                </option>
              ))}
            </NativeSelect>
          </label>
        ))}
      </div>
      <div aria-live="polite" className="space-y-1 text-sm tabular-nums">
        <p className="text-xl font-semibold text-(--heading)">
          {likelihood === null ? (observed ? 'No catches' : 'No records') : formatRate(likelihood) + ' drop rate'}
        </p>
        {catches !== null && drops !== null && quantity !== null && perCatch !== null && (
          <>
            <p>
              {units(drops, 'catch', 'catches')} with drops out of {number.format(catches)}
              {sample(catches) && ', small sample'}
            </p>
            <p>
              {units(quantity, 'item')}, {Number(perCatch.toPrecision(4))} per catch
            </p>
          </>
        )}
        <p className="text-(--muted)">
          {units(observed, 'day')} with records
          {partial > 0 && ', ' + partial + ' partial ' + (partial === 1 ? 'month' : 'months')}
          {missing > 0 && ', ' + units(missing, 'missing month')}
        </p>
      </div>
      <Button variant="outline" onClick={onSql}>
        Open in SQL editor
      </Button>
      <TrendDownloads rows={selected} archive={archive} query={query} />
    </fieldset>
  );
}

const pageSize = 12;

function MonthlyRows({ rows }: { rows: LootMonth[] }) {
  const [page, setPage] = useState(0);
  const first = page * pageSize;
  const visible = rows.slice(first, first + pageSize);
  return (
    <section className="space-y-3">
      <p className="text-sm text-(--muted)">
        Each bar shows the percentage of catches with at least one drop. Counts below {MIN_SAMPLE} catches are small
        samples.
      </p>
      <ul className="divide-y divide-(--line) text-sm tabular-nums">
        {visible.map((row) => {
          const { likelihood, catches, drops, quantity } = summarizeTrend([row]);
          return (
            <li key={row.month} className="grid items-center gap-x-4 gap-y-1 py-3 sm:grid-cols-[8rem_1fr_13rem]">
              <div className="font-medium">
                {monthLabel(row)}
                {row.coverage === 'partial' && (
                  <span className="block text-xs text-(--link)">Partial, {units(row.observed_days, 'day')}</span>
                )}
              </div>
              {likelihood === null || catches === null || drops === null || quantity === null ? (
                <span className="text-(--muted) sm:col-span-2">
                  {row.coverage === 'missing' ? 'No records' : 'No catches'}
                </span>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <div aria-hidden="true" className="h-3 flex-1 overflow-hidden rounded-full bg-(--wash)">
                      <div className="h-full rounded-full bg-(--primary)" style={{ width: likelihood + '%' }} />
                    </div>
                    <span className="w-20 text-right font-semibold">{formatRate(likelihood)}</span>
                  </div>
                  <div className="text-xs text-(--muted) sm:text-right">
                    {number.format(drops)} of {units(catches, 'catch', 'catches')}, {units(quantity, 'item')}
                    {sample(catches) && <span className="block text-(--link)">Small sample</span>}
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>
      {rows.length > pageSize && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <Button variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <span role="status">
            {first + 1}–{first + visible.length} of {rows.length}
          </span>
          <Button variant="outline" disabled={first + pageSize >= rows.length} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </div>
      )}
    </section>
  );
}

export function TrendResults({
  rows,
  archive,
  query,
  initial,
  active,
  label,
  alternative,
  onSql,
}: Trend & {
  onSql: (draft: TrendDraft) => void;
  initial?: TrendSelection;
  active: boolean;
  label?: string;
  alternative?: { setup: MouseSetup; rows: LootMonth[]; label: string };
}) {
  const [period, setPeriod] = useState(initial?.period ?? { start: 0, end: rows.length - 1 });
  const [compare, setCompare] = useState<Period | undefined>(initial?.compare ?? (alternative ? period : undefined));
  const compareSetup = alternative?.setup;
  const [chart, setChart] = useState(initial?.chart);
  const showComparison = chart === 'compare' && !!compare;
  const chartPeriod = showComparison ? compare : period;
  const chartRows = showComparison && alternative ? alternative.rows : rows;
  const chartLabel = showComparison && alternative ? alternative.label : label;
  function open(side: TrendDraft['side']) {
    onSql({ trend: { query, period, compare, compareSetup, chart }, side });
  }
  // Publish the visible selection before a following link can change the hash.
  useLayoutEffect(() => {
    if (!active) return;
    const hash = trendHash(archive, { query, period, compare, compareSetup, chart });
    if (hash !== window.location.hash) window.history.replaceState(window.history.state, '', hash);
  }, [active, archive, query, period, compare, compareSetup, chart]);
  const selected = slice(chartRows, chartPeriod);
  return (
    <div className="space-y-5 border-t border-(--line) pt-5">
      <HistoryChart first={{ label: label ?? 'All setups', rows }} second={alternative} />
      <p className="text-sm text-(--muted)">
        Copy the page URL to reopen these dates and filters while this snapshot is available.
      </p>
      <div className={'grid gap-4 ' + (compare ? 'lg:grid-cols-2' : '')}>
        <Summary
          archive={archive}
          query={query}
          title="Selected period"
          label={label}
          period={period}
          rows={rows}
          onSql={() => open('selected')}
          onChange={setPeriod}
        />
        {compare && (
          <Summary
            archive={archive}
            query={alternative ? { ...query, setup: alternative.setup } : query}
            title="Comparison period"
            label={alternative?.label ?? label}
            period={compare}
            rows={alternative?.rows ?? rows}
            onSql={() => open('comparison')}
            onChange={setCompare}
          />
        )}
      </div>
      {!alternative && rows.length > 1 && (
        <Button
          variant="outline"
          aria-expanded={!!compare}
          onClick={() => {
            if (compare) {
              setCompare(undefined);
              setChart(undefined);
            } else if (period.start > 0)
              setCompare({ start: Math.max(0, period.start - (period.end - period.start + 1)), end: period.start - 1 });
            else if (period.end < rows.length - 1)
              setCompare({ start: period.end + 1, end: Math.min(rows.length - 1, 2 * period.end + 1) });
            else {
              const split = Math.floor(rows.length / 2);
              setPeriod({ start: 0, end: split - 1 });
              setCompare({ start: split, end: rows.length - 1 });
            }
          }}
        >
          {compare ? 'Remove comparison' : 'Compare periods'}
        </Button>
      )}
      <section aria-label="Monthly drops" className="space-y-3">
        <h3 className="font-semibold text-(--heading)">Monthly drops</h3>
        {compare && (
          <>
            <DirectoryFilters
              label="Chart period"
              value={showComparison ? 'compare' : 'selected'}
              options={[
                { value: 'selected', label: 'Selected period' },
                { value: 'compare', label: 'Comparison period' },
              ]}
              onChange={(value) => setChart(value === 'compare' ? 'compare' : undefined)}
            />
            <p role="status" className="text-sm font-medium wrap-anywhere">
              {chartLabel && chartLabel + ' · '}
              {monthLabel(selected[0])}
              {selected.length > 1 && ' to ' + monthLabel(selected[selected.length - 1])}
            </p>
          </>
        )}
        <MonthlyRows key={(chart ?? 'selected') + '-' + chartPeriod.start + '-' + chartPeriod.end} rows={selected} />
      </section>
    </div>
  );
}
