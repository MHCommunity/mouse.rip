import { useState, type PointerEvent } from 'react';
import { ChartTooltip } from '@/components/chart-tooltip';
import type { LootMonth } from '@/lib/archive-trend';
import type { HuntArchive } from '@/lib/hunt-archive';
import { MIN_SAMPLE } from '@/lib/attraction';
import { rateAxis } from './rate-axis';
import { formatRate, monthLabel } from './month-format';

type Series = { label: string; rows: LootMonth[] };
const rate = (row: LootMonth) => (row.catches ? (100 * row.drop_hunts!) / row.catches : null);
const counts = new Intl.NumberFormat('en-US');

function details(row: LootMonth) {
  const value = rate(row);
  if (value === null) return row.coverage === 'missing' ? 'No archive records' : 'No matching catches';
  return (
    formatRate(value) +
    ' · ' +
    counts.format(row.drop_hunts!) +
    ' of ' +
    counts.format(row.catches!) +
    (row.catches === 1 ? ' catch' : ' catches') +
    (row.catches! < MIN_SAMPLE ? ' · small sample' : '')
  );
}

export function HistoryChart({ first, second }: { first: Series; second?: Series }) {
  const series = (second ? [first, second] : [first]).map(({ label, rows }) => ({
    label,
    values: rows.map(rate),
    describe: (index: number) => details(rows[index]),
  }));
  return <Timeline rows={first.rows} series={series} metric="rates" />;
}

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumSignificantDigits: 3 });

function countAxis(values: number[]) {
  const max = Math.max(1, ...values);
  const base = 10 ** Math.floor(Math.log10(max / 5));
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map((n) => n * base).find((n) => n * 5 >= max) ?? max);
  const steps = Math.ceil(max / step);
  return { bottom: 0, top: steps * step, ticks: Array.from({ length: steps + 1 }, (_, i) => i * step) };
}

export function HuntChart({ months }: { months: HuntArchive['coverage']['months'] }) {
  const series = (['hunts', 'catches'] as const).map((field) => ({
    label: field === 'hunts' ? 'Contributed hunts' : 'Successful catches',
    values: months.map((row) => (row.observed_days ? row[field] : null)),
    describe: (index: number) =>
      months[index].observed_days ? counts.format(months[index][field]) : 'No archive records',
  }));
  return <Timeline rows={months} series={series} metric="counts" />;
}

type Line = { label: string; values: (number | null)[]; describe: (index: number) => string };
type Month = { month: string; observed_days: number; partial?: boolean; coverage?: LootMonth['coverage'] };

export function Timeline({
  rows,
  series,
  metric,
  annual,
}: {
  annual?: { title: string; caption: string };
  rows: Month[];
  series: Line[];
  metric: 'rates' | 'counts';
}) {
  const label = annual ? (r: Month) => r.month.slice(0, 4) : monthLabel;
  const unit = annual ? 'year' : 'month';
  const rates = metric === 'rates';
  const last = rows.length - 1;
  const latest = rows.findLastIndex((_, i) => series.some((line) => line.values[i] !== null));
  const [cursor, setCursor] = useState<number>();
  const [activeLine, setActiveLine] = useState<number>();
  const index = Math.min(cursor ?? (latest < 0 ? last : latest), last);
  const active = rows[index];
  const [full, setFull] = useState(false);
  const values = series.flatMap((s) => s.values.filter((n) => n !== null));
  const { bottom, top, ticks, outside } = rates ? rateAxis(values, full) : { ...countAxis(values), outside: 0 };
  const offScale = (v: number) => v < bottom || v > top;
  const x = (i: number) => (last ? i / last : 0.5);
  const y = (v: number) => (top - v) / (top - bottom);
  function pointY(line: Line, i: number) {
    const value = line.values[i];
    return value === null ? null : Math.min(1, Math.max(0, y(value)));
  }
  const positions = series.map((line) => pointY(line, index));
  const selectedY = positions[activeLine ?? 0] ?? positions.find((pos) => pos !== null);
  function inspect(event: PointerEvent<HTMLInputElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const next = Math.max(0, Math.min(last, Math.round((last * (event.clientX - rect.left)) / rect.width)));
    const pointerY = (event.clientY - rect.top) / rect.height;
    const distance = (line: Line) => {
      const position = pointY(line, next);
      return position === null ? Infinity : Math.abs(position - pointerY);
    };
    setCursor(next);
    setActiveLine(series[1] && distance(series[1]) < distance(series[0]) ? 1 : 0);
  }
  const readout = series.map((s) => s.label + ' ' + s.describe(index)).join('. ');
  const date =
    label(active) +
    (active.coverage === 'partial' || (active.partial && active.observed_days > 0)
      ? ' · ' + active.observed_days + (active.observed_days === 1 ? ' day recorded' : ' days recorded')
      : '');
  return (
    <section
      aria-label={annual ? annual.title : rates ? 'Full drop history' : 'Full hunt history'}
      className="space-y-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <h3 className="font-semibold text-(--heading)">
          {annual ? annual.title : rates ? 'Monthly drop rate' : 'Hunts and catches over time'}
        </h3>
        <span className="text-sm text-(--muted)">
          {label(rows[0])}
          {last > 0 && ' – ' + label(rows[last])} · {rows.length} {unit}
          {last > 0 && 's'}
        </span>
      </div>
      {latest < 0 ? (
        <p className="text-sm text-(--muted)">
          {annual ? 'No observations for these years.' : 'No catches to plot in this archive.'}
        </p>
      ) : (
        <>
          {outside > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-(--muted)">
                {full
                  ? 'Showing all recorded rates.'
                  : 'Arrows mark ' +
                    outside +
                    (outside === 1 ? ' rate' : ' rates') +
                    ' outside the scale. Select a ' +
                    unit +
                    ' for exact counts.'}
              </span>
              <button type="button" className="tap-area source-link" onClick={() => setFull(!full)}>
                {full ? 'Focus on typical rates' : 'Show full range'}
              </button>
            </div>
          )}
          <div className="rounded-xl border border-(--line) px-3 py-4 sm:px-5">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-1">
              <span className="font-medium text-(--heading) tabular-nums">{date}</span>
              <span className="text-xs text-(--muted)">Hover, tap, or use the arrow keys to inspect a {unit}.</span>
            </div>
            <div className={'grid gap-3 ' + (series.length > 1 ? 'sm:grid-cols-2' : '')}>
              {series.map((s, i) => (
                <div key={i} className="min-w-0 text-sm">
                  <div className="flex items-center gap-2 font-medium">
                    <span
                      aria-hidden="true"
                      className={
                        'w-6 shrink-0 border-t-[3px] ' +
                        (i ? 'border-dashed border-(--positive)' : 'border-(--primary)')
                      }
                    />
                    <span className="wrap-anywhere">{s.label}</span>
                  </div>
                  <div className="mt-0.5 text-(--muted) tabular-nums">{s.describe(index)}</div>
                </div>
              ))}
            </div>
            <div className="relative mt-7 mr-2 mb-8 ml-14 h-48 text-xs tabular-nums focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-(--link) sm:h-60">
              {ticks.map((t) => (
                <div key={t} className="absolute inset-x-0 border-t border-(--line)" style={{ top: y(t) * 100 + '%' }}>
                  <span className="absolute right-full -translate-y-1/2 pr-2 text-(--muted)">
                    {rates ? t + '%' : compact.format(t)}
                  </span>
                </div>
              ))}
              {rows.map((r, i) => {
                const yearly = annual || last > 24;
                const edge = i === 0 || i === last;
                const year = Number(r.month.slice(0, 4));
                const text = yearly ? String(year) : monthLabel(r);
                const middle = yearly
                  ? year ===
                      Math.round((Number(rows[0].month.slice(0, 4)) + Number(rows[last].month.slice(0, 4))) / 2) &&
                    r.month.endsWith('-01')
                  : false;
                const stride = annual
                  ? Math.ceil(rows.length / 10)
                  : yearly
                    ? Math.ceil(rows.length / 120)
                    : Math.ceil(rows.length / 6);
                const tick = yearly ? r.month.endsWith('-01') && year % stride === 0 : i % stride === 0;
                const space = Math.min(x(i), 1 - x(i));
                if (!edge && !(middle && space > 0.25) && !(tick && space > (yearly ? 0.07 : 0.16))) return null;
                const narrow = edge || (middle && space > 0.25);
                return (
                  <div
                    key={r.month}
                    className={
                      'absolute inset-y-0 border-l border-dashed border-(--line) ' + (narrow ? '' : 'hidden sm:block')
                    }
                    style={{ left: x(i) * 100 + '%' }}
                  >
                    <span
                      className={
                        'absolute top-full pt-2 whitespace-nowrap text-(--muted) ' +
                        (x(i) > 0.9 ? '-translate-x-full' : x(i) < 0.1 ? '' : '-translate-x-1/2')
                      }
                    >
                      {text}
                    </span>
                  </div>
                );
              })}
              {activeLine !== undefined && selectedY !== undefined && (
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 border-t border-dotted border-(--muted)"
                  style={{ top: 100 * selectedY + '%' }}
                />
              )}
              <svg
                aria-hidden="true"
                className="absolute inset-0 size-full overflow-visible"
                viewBox="0 0 1000 240"
                preserveAspectRatio="none"
              >
                {series.map((s, j) => {
                  // A gap must start a new line. A zero-length segment keeps an isolated observation visible.
                  let pen = false;
                  const path = s.values
                    .map((v, i) => {
                      if (v === null || offScale(v)) {
                        pen = false;
                        return '';
                      }
                      const point = (1000 * x(i)).toFixed(2) + ' ' + (240 * y(v)).toFixed(2);
                      // Partial totals would imply a decline at the edges of the archive.
                      const partial = !rates && rows[i].partial;
                      const cmd = pen && !partial ? 'L' + point : 'M' + point + 'L' + point;
                      pen = !partial;
                      return cmd;
                    })
                    .join(' ');
                  return (
                    <path
                      key={j}
                      d={path}
                      fill="none"
                      stroke={j ? 'var(--positive)' : 'var(--primary)'}
                      strokeWidth="2.25"
                      strokeDasharray={j ? '6 4' : undefined}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  );
                })}
              </svg>
              <div
                aria-hidden="true"
                className={
                  'absolute inset-y-0 border-l border-(--muted)' + (activeLine !== undefined ? ' border-dotted' : '')
                }
                style={{ left: 100 * x(index) + '%' }}
              />
              {series.map((s, j) =>
                s.values.map((v, i) => {
                  const selected = i === index;
                  if (v !== null && offScale(v))
                    return (
                      <span
                        key={i}
                        aria-hidden="true"
                        className={
                          'absolute -translate-x-1/2 font-bold ' +
                          (selected ? 'text-xl ' : 'text-sm ') +
                          (j ? 'text-(--positive)' : 'text-(--primary)')
                        }
                        style={{
                          left: 100 * x(i) + '%',
                          top: v > top ? '0%' : '100%',
                          transform: 'translate(' + (series.length === 1 ? 0 : j ? 5 : -5) + 'px,-50%)',
                        }}
                      >
                        {v > top ? '▲' : '▼'}
                      </span>
                    );
                  if (v === null || (!annual && !selected && (rates || !rows[i].partial))) return null;
                  return (
                    <span
                      key={i}
                      aria-hidden="true"
                      className={
                        'absolute -translate-1/2 rounded-full border-(--panel) ' +
                        (selected ? 'size-3 border-2 ' : 'size-1.5 border ') +
                        (j ? 'bg-(--positive)' : 'bg-(--primary)')
                      }
                      style={{ left: 100 * x(i) + '%', top: 100 * y(v) + '%' }}
                    />
                  );
                }),
              )}
              <input
                type="range"
                min={0}
                max={last}
                step={1}
                value={index}
                aria-label={
                  annual
                    ? 'Inspect ' + annual.title
                    : rates
                      ? 'Inspect monthly drop rates'
                      : 'Inspect monthly hunts and catches'
                }
                aria-valuetext={date + '. ' + readout}
                className="absolute inset-0 size-full cursor-crosshair touch-pan-y appearance-none opacity-0 [&::-webkit-slider-thumb]:w-px [&::-webkit-slider-thumb]:appearance-none"
                onChange={(e) => setCursor(Number(e.target.value))}
                onPointerDown={inspect}
                onPointerMove={(e) => {
                  if (e.pointerType !== 'touch' || e.buttons) inspect(e);
                }}
                onPointerLeave={(e) => {
                  if (e.pointerType !== 'touch') setActiveLine(undefined);
                }}
                onPointerCancel={() => setActiveLine(undefined)}
                onBlur={() => setActiveLine(undefined)}
                onFocus={(e) => {
                  if (e.currentTarget.matches(':focus-visible')) setActiveLine(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setActiveLine(undefined);
                  else if (
                    ['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Home', 'End', 'PageDown', 'PageUp'].includes(
                      e.key,
                    )
                  )
                    setActiveLine(0);
                }}
              />
              {activeLine !== undefined && (
                <ChartTooltip
                  date={label(active)}
                  x={x(index)}
                  y={selectedY ?? 0.5}
                  values={series.map((line, i) => {
                    const value = line.values[index];
                    return {
                      label: line.label,
                      value: value === null ? line.describe(index) : rates ? formatRate(value) : counts.format(value),
                      color: i ? 'var(--positive)' : 'var(--primary)',
                    };
                  })}
                />
              )}
            </div>
          </div>
          <p className="text-xs text-(--muted)">
            {annual ? (
              annual.caption
            ) : rates ? (
              <>
                Each line shows the share of successful catches with a drop. Gaps mean no records or no matching
                catches. Months with fewer than {MIN_SAMPLE} catches have small samples.
              </>
            ) : (
              'Gaps mean no hunts were recorded. Dots off the lines show totals for partial months.'
            )}
          </p>
        </>
      )}
    </section>
  );
}
