import React, { useRef, useState } from 'react';
import { compareCheeseOrder } from '@/lib/cheese-order';
import { normalizeSearchText } from '@/lib/normalize-search-text';
import { formatCount } from '@/utils';
import { SearchField } from '@/components/field-guide/search-field';
import { Link } from '@/components/site-link';
import { Place } from './place';
import { SectionHeading } from '@/components/section-heading';
import type { Cell, DataSet } from '@/lib/hunt-data';

export const control =
  'mt-1.5 block min-h-11 w-full rounded-lg border border-zinc-950/40 bg-white px-3 py-2 text-base text-zinc-950 focus:ring-2 focus:ring-pink-500 sm:text-sm dark:border-white/35 dark:bg-zinc-900 dark:text-white dark:scheme-dark';
export const action =
  'font-medium text-pink-700 underline underline-offset-2 hover:text-pink-900 dark:text-pink-300 dark:hover:text-pink-200';
const formatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
/** For rates too small for two decimals: 0.0000002, never 2.0e-7. */
const small = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 2 });
const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
/** Below this many hunts a rate can swing a long way, so those rows go last when ranked by rate. */
const SMALL_SAMPLE = 100;
function display(value: Cell, percent: boolean) {
  // MHCT sends dates as 2026-12-18. They stay that way in the rows so they sort, and read as Dec 18, 2026.
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return day.format(new Date(value));
  if (typeof value !== 'number') return value || '—';
  const amount = value > 0 && value < 0.01 ? small.format(value) : formatter.format(value);
  return percent ? amount + '%' : amount;
}

// Attraction and loot lookups share the same leading columns and confidence interval.
function RateList({ title, rows, loot }: { title: string; rows: Cell[][]; loot: boolean }) {
  return (
    <ul
      aria-label={title}
      className="divide-y divide-(--line) rounded-xl border border-(--line) bg-(--panel) shadow-(--lift)"
    >
      {rows.map(([location, stage, cheese, rate, margin, ...sample], i) => {
        const [quantity, , perHunt, catches, hunts] = loot ? sample : [null, null, null, null, sample[0]];
        const small = typeof hunts === 'number' && hunts < SMALL_SAMPLE;
        return (
          <li
            key={i}
            className={
              'grid items-center gap-x-6 gap-y-2 p-4 text-sm sm:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_auto] lg:px-5' +
              (small ? ' bg-(--paper)' : '')
            }
          >
            <Place linked name={String(location)} stage={String(stage ?? '')} />
            <div>
              <span className="font-medium">{cheese}</span>
              <p className="text-(--muted)">
                {loot && <>{display(catches, false)} catches in </>}
                {display(hunts, false)} hunts
                {small && <> · small sample</>}
              </p>
            </div>
            <div className="flex items-center justify-between gap-2 sm:block sm:min-w-36 sm:text-right">
              <p>
                <strong className="text-lg text-(--plum)">{display(rate, true)}</strong>{' '}
                {loot ? 'drop chance' : 'attraction'}
              </p>
              {/* One decimal: a margin given as ±1.26% claims more than the sample knows. */}
              {typeof margin === 'number' && <span className="text-xs text-(--muted)">±{margin.toFixed(1)}%</span>}
            </div>
            {loot && (
              <p className="text-xs text-(--muted) sm:col-span-3 sm:pl-14">
                {display(quantity, false)} per drop · {display(perHunt, false)} per hunt
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function Results({
  data,
  rates,
  showAllTime,
  linkFor,
}: {
  data: DataSet;
  rates?: 'mouse' | 'loot';
  showAllTime?: () => void;
  /** Where the name in the first column leads, if anywhere. */
  linkFor?: (name: string) => string | undefined;
}) {
  const search = useRef<HTMLInputElement>(null);
  const [filter, setFilter] = useState('');
  const [limit, setLimit] = useState(25);
  const [sort, setSort] = useState({ column: data.sort ?? -1, direction: -1 });
  const { title, note, summary, columns, rows } = data;
  const hunts = columns.indexOf('Hunts');
  const stacked = columns.length >= 4;
  const name = (cell: Cell) => {
    const href = typeof cell === 'string' ? linkFor?.(cell) : undefined;
    return href ? (
      <Link href={href} className={action}>
        {cell}
      </Link>
    ) : (
      display(cell, false)
    );
  };
  function orderBy(column: number) {
    const numeric = rows.some((row) => typeof row[column] === 'number');
    setSort({ column, direction: sort.column === column ? -sort.direction : numeric ? -1 : 1 });
  }
  const needle = normalizeSearchText(filter);
  const matches = needle ? rows.filter((row) => normalizeSearchText(row.join(' ')).includes(needle)) : [...rows];
  // Ranked by rate, "2 catches in 5 hunts, 100%" would come first, so small samples go after the rest.
  const small = (row: Cell[]) =>
    rates && sort.column === data.sort && hunts >= 0 && Number(row[hunts]) < SMALL_SAMPLE ? 1 : 0;
  if (sort.column >= 0)
    matches.sort((a, b) => {
      const x = a[sort.column],
        y = b[sort.column];
      if (small(a) !== small(b)) return small(a) - small(b);
      if (x === y) return 0;
      if (x === null || y === null) return x === null ? 1 : -1;
      if (columns[sort.column] === 'Cheese') {
        const order = compareCheeseOrder(String(x), String(y));
        if (order) return sort.direction * order;
      }
      return (
        sort.direction *
        (typeof x === 'number' && typeof y === 'number'
          ? x - y
          : String(x).localeCompare(String(y), 'en', { numeric: true }))
      );
    });
  return (
    <section className="min-w-0 space-y-3">
      <SectionHeading>{title}</SectionHeading>
      {!rows.length ? (
        <div>
          <p role="status">MHCT has no records for this selection.</p>
          {showAllTime && (
            <button type="button" className={action + ' min-h-10'} onClick={showAllTime}>
              Search all time
            </button>
          )}
        </div>
      ) : (
        <>
          {summary && <p className="text-lg font-semibold text-(--plum)">{summary}</p>}
          {note && <p className="max-w-3xl text-sm/6 text-(--muted)">{note}</p>}
          <div className="grid gap-3 sm:max-w-3xl sm:grid-cols-2">
            {rows.length > 10 && (
              <label className="block min-w-0 text-sm font-medium">
                Filter
                <SearchField
                  ref={search}
                  aria-label={'Filter ' + title.toLowerCase()}
                  className="mt-1.5"
                  value={filter}
                  onChange={(e) => {
                    setFilter(e.target.value);
                    setLimit(25);
                  }}
                />
              </label>
            )}
            {stacked && (
              <div className={(rates ? '' : 'lg:hidden ') + 'flex min-w-0 flex-1 items-end gap-3'}>
                <label className="min-w-0 grow text-sm font-medium">
                  Sort by
                  <select className={control} value={sort.column} onChange={(e) => orderBy(Number(e.target.value))}>
                    <option value="-1">Original order</option>
                    {columns.map((label, i) => (
                      <option value={i} key={label}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                {sort.column >= 0 && (
                  <button type="button" className={action + ' py-2 text-sm'} onClick={() => orderBy(sort.column)}>
                    {sort.direction === 1 ? 'Ascending ↑' : 'Descending ↓'}
                  </button>
                )}
              </div>
            )}
          </div>
          {filter && (
            <div className="flex flex-wrap items-center gap-x-4 text-sm">
              <p role="status">{matches.length ? formatCount(matches.length, 'match', 'matches') : 'No matches.'}</p>
              <button
                type="button"
                className={action + ' min-h-10'}
                onClick={() => {
                  setFilter('');
                  setLimit(25);
                  search.current?.focus();
                }}
              >
                Clear filter
              </button>
            </div>
          )}
          {!matches.length ? null : rates ? (
            <RateList title={title} rows={matches.slice(0, limit)} loot={rates === 'loot'} />
          ) : (
            <>
              {stacked && (
                <div className="lg:hidden">
                  <ul aria-label={title} className="mt-4 divide-y divide-zinc-200 dark:divide-zinc-700">
                    {matches.slice(0, limit).map((row, i) => (
                      <li key={i} className="py-4">
                        <p className="font-semibold">{name(row[0])}</p>
                        <dl className="mt-2 grid grid-cols-2 gap-x-5 gap-y-2 text-sm tabular-nums sm:grid-cols-3">
                          {columns.slice(1).map(
                            (label, j) =>
                              row[j + 1] !== '' && (
                                <div key={label}>
                                  <dt className="text-xs text-zinc-600 dark:text-zinc-300">
                                    {label.replace(/ %$/, '')}
                                  </dt>
                                  <dd>{display(row[j + 1], label.endsWith('%'))}</dd>
                                </div>
                              ),
                          )}
                        </dl>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div
                className={
                  (stacked ? 'hidden lg:block ' : '') +
                  'overflow-x-auto rounded-xl border border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-900'
                }
              >
                <table aria-label={title} className="w-full text-left text-sm tabular-nums">
                  <thead className="bg-zinc-100 dark:bg-zinc-800">
                    <tr>
                      {columns.map((label, i) => {
                        const active = sort.column === i;
                        return (
                          <th
                            scope="col"
                            key={label}
                            aria-sort={active ? (sort.direction === 1 ? 'ascending' : 'descending') : undefined}
                          >
                            <button
                              type="button"
                              className="w-full cursor-pointer px-3 py-3 text-left font-semibold whitespace-nowrap hover:underline"
                              onClick={() => orderBy(i)}
                            >
                              {label}
                              {active ? (sort.direction === 1 ? ' ↑' : ' ↓') : ''}
                            </button>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {matches.slice(0, limit).map((row, i) => (
                      <tr key={i} className="border-t border-zinc-200 dark:border-zinc-700">
                        {row.map((cell, j) => (
                          <td className="px-3 py-2 whitespace-nowrap" key={columns[j]}>
                            {j === 0 ? name(cell) : display(cell, columns[j].endsWith('%'))}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {matches.length > limit && (
            <button className={action} onClick={() => setLimit(limit + 50)}>
              Show more ({limit} of {matches.length.toLocaleString('en-US')})
            </button>
          )}
        </>
      )}
    </section>
  );
}
