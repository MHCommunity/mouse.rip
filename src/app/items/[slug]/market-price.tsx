'use client';

import { ChartTooltip } from '@/components/chart-tooltip';
import { HEADLINE_PANEL } from '@/components/panel';
import { ArrowUpRightIcon } from '@heroicons/react/20/solid';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { formatGold, formatSb } from '@/utils';
import { ScrollRegion } from '@/components/wide-table';
import { SectionHeading } from '@/components/section-heading';

import {
  DAY_MS,
  formatPriceDate as formatDate,
  isCurrentPrice,
  marketHistory,
  nearestTrade,
  type PricePoint,
} from '@/lib/market-history';

type State =
  | { status: 'loading' }
  | { status: 'ready'; data: PricePoint[] }
  | { status: 'empty' }
  | { status: 'error' };

const RANGES = [
  { key: '90d', label: '90d', days: 90, period: 'over 90 days' },
  { key: '1y', label: '1y', days: 365, period: 'over the past year' },
  { key: 'all', label: 'All', days: Number.POSITIVE_INFINITY, period: null },
] as const;

type RangeKey = (typeof RANGES)[number]['key'];

function formatCompact(value: number): string {
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

// The canvas and its HTML labels share the same proportions at every width.
const H = 220;
const PRICE_TOP = 10;
const PRICE_BOTTOM = 168;

function PriceChart({ series }: { series: PricePoint[] }) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const first = series[0];
  const last = series[series.length - 1];
  const span = last.time - first.time;

  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const { min, max } = useMemo(
    () => ({
      min: series.reduce((v, p) => Math.min(v, p.price), first.price),
      max: series.reduce((v, p) => Math.max(v, p.price), first.price),
    }),
    [first.price, series],
  );
  const ticks = min === max ? [min] : [max, (max + min) / 2, min];
  const heightAt = (price: number) => {
    const fraction = min === max ? 0.5 : (max - price) / (max - min);
    return (PRICE_TOP + fraction * (PRICE_BOTTOM - PRICE_TOP)) / H;
  };
  const top = (price: number) => heightAt(price) * 100 + '%';
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let active = true;
    let destroy: (() => void) | undefined;
    import('./price-plot')
      .then(({ drawPricePlot }) => {
        if (active) destroy = drawPricePlot(element, series, min, max);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      destroy?.();
    };
  }, [series, min, max]);

  const hovered = hoverIndex !== null ? series[hoverIndex] : null;

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const fraction = (event.clientX - rect.left) / rect.width;
    setHoverIndex(nearestTrade(series, first.time + fraction * span));
  };

  const stroke = last.price === first.price ? 'currentColor' : last.price > first.price ? '#059669' : '#e11d48';
  const summary = `Price history from ${formatDate(first.date)} to ${formatDate(last.date)}: ${formatGold(first.price)} to ${formatGold(
    last.price,
  )} gold, ranging ${formatGold(min)} to ${formatGold(max)}.`;

  if (failed)
    return <p className="text-sm text-(--muted)">Chart unavailable. Open the table below for daily prices.</p>;
  return (
    <div>
      {/* Hover readout. Holds its height when empty so the chart doesn't jump. */}
      <div className="grid min-h-10 grid-cols-[auto_auto] items-center justify-end gap-x-3 gap-y-1 text-right text-xs text-zinc-600 tabular-nums sm:flex sm:min-h-5 sm:flex-wrap dark:text-zinc-400">
        {hovered && (
          <>
            <span>{formatDate(hovered.date)}</span>
            <span className="font-medium text-zinc-700 dark:text-zinc-200">{formatGold(hovered.price)} gold</span>
            {hovered.sb_price != null && <span>{formatSb(hovered.sb_price)} SUPER|brie+</span>}
            {hovered.volume != null && <span>{formatCompact(hovered.volume)} traded</span>}
          </>
        )}
      </div>
      <div className="mt-1 flex">
        <div aria-hidden="true" className="relative w-11 shrink-0">
          {ticks.map((value, i) => (
            <span
              key={i}
              className="pointer-events-none absolute right-2 -translate-y-1/2 text-[11px] text-zinc-600 tabular-nums dark:text-zinc-400"
              style={{ top: top(value) }}
            >
              {formatCompact(value)}
            </span>
          ))}
        </div>
        <div className="relative aspect-[640/220] min-w-0 flex-1" style={{ color: stroke }}>
          {ticks.map((value) => (
            <div
              key={value}
              aria-hidden="true"
              className="absolute inset-x-0 border-t border-dashed border-zinc-200 dark:border-zinc-800"
              style={{ top: top(value) }}
            />
          ))}
          <div className="absolute inset-0">
            <canvas
              ref={canvas}
              role="img"
              aria-label={summary}
              className="size-full [--volume:var(--color-zinc-300)] dark:[--volume:var(--color-zinc-700)]"
              onPointerDown={handlePointerMove}
              onPointerMove={handlePointerMove}
              onPointerLeave={() => setHoverIndex(null)}
              onPointerCancel={() => setHoverIndex(null)}
            />
          </div>
          {hovered && (
            <>
              <ChartTooltip
                x={(hovered.time - first.time) / span}
                y={heightAt(hovered.price)}
                date={formatDate(hovered.date)}
                values={[
                  {
                    label: 'Average price',
                    value: formatGold(hovered.price) + 'g',
                    color: stroke === 'currentColor' ? 'var(--ink)' : stroke,
                  },
                  ...(hovered.volume == null
                    ? []
                    : [{ label: 'Volume', value: formatGold(hovered.volume), color: 'var(--color-zinc-400)' }]),
                ]}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 border-t border-dotted border-(--muted)"
                style={{ top: top(hovered.price) }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0"
                style={{ left: ((hovered.time - first.time) / span) * 100 + '%' }}
              >
                <div className="absolute top-[4.55%] bottom-[2.73%] border-l border-dotted border-(--muted)" />
                <div
                  className="absolute size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-current"
                  style={{ top: top(hovered.price) }}
                />
              </div>
            </>
          )}
        </div>
      </div>
      <div
        aria-hidden="true"
        className="mt-1 ml-11 flex justify-between text-[11px] text-zinc-600 tabular-nums dark:text-zinc-400"
      >
        <span>{formatDate(series[0].date)}</span>
        <span>{formatDate(series[series.length - 1].date)}</span>
      </div>
    </div>
  );
}

export function MarketPrice({ itemId }: { itemId: number }) {
  const [result, setResult] = useState<{ itemId: number; attempt: number; state: State } | null>(null);
  const [attempt, setAttempt] = useState(0);
  // Don't leave the previous item's chart up while this one loads.
  const state: State = result?.itemId === itemId && result.attempt === attempt ? result.state : { status: 'loading' };

  useEffect(() => {
    let active = true;
    const setState = (next: State) => setResult({ itemId, attempt, state: next });
    // Without a limit, a request that stalls leaves the loading block pulsing with no "Try again".
    fetch(`https://api.markethunt.win/items/${itemId}`, { signal: AbortSignal.timeout(15_000) })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        if (!active) return;
        if (!data || typeof data !== 'object' || !('market_data' in data)) throw new Error('Missing market data');
        const points = marketHistory(data.market_data, Date.now());
        if (points.length === 0) {
          setState({ status: 'empty' });
        } else {
          setState({ status: 'ready', data: points });
        }
      })
      .catch(() => active && setState({ status: 'error' }));
    return () => {
      active = false;
    };
  }, [itemId, attempt]);

  return (
    <section className="mt-10">
      <SectionHeading id="marketplace">Marketplace price</SectionHeading>

      {state.status === 'empty' && (
        <p className="mt-4 rounded-2xl px-4 py-3 text-sm text-zinc-700 ring-1 ring-zinc-200 dark:text-zinc-300 dark:ring-zinc-800">
          No price history for this item. <MarkethuntLink itemId={itemId}>Check it on Markethunt</MarkethuntLink>.
        </p>
      )}

      {state.status === 'loading' && attempt === 0 && (
        <div className="mt-4 h-64 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-800" />
      )}

      {/* While a retry is under way the message stays, with its button, so the keyboard isn't left on nothing. */}
      {(state.status === 'error' || (state.status === 'loading' && attempt > 0)) && (
        <p
          role="alert"
          className="mt-4 rounded-2xl px-4 py-3 text-sm text-zinc-700 ring-1 ring-zinc-200 dark:text-zinc-300 dark:ring-zinc-800"
        >
          Couldn’t load prices from Markethunt.{' '}
          <button
            type="button"
            aria-disabled={state.status === 'loading'}
            onClick={() => state.status === 'error' && setAttempt((n) => n + 1)}
            className="font-medium text-pink-700 underline underline-offset-2 hover:text-pink-900 aria-disabled:text-zinc-500 aria-disabled:no-underline dark:text-pink-300 dark:hover:text-pink-200 dark:aria-disabled:text-zinc-400"
          >
            {state.status === 'loading' ? 'Trying again…' : 'Try again'}
          </button>{' '}
          or <MarkethuntLink itemId={itemId}>open it on Markethunt</MarkethuntLink>.
        </p>
      )}

      {state.status === 'ready' && <MarketCard itemId={itemId} series={state.data} />}
    </section>
  );
}

/** The item's page on Markethunt, which opens in a new tab. */
function MarkethuntLink({ itemId, children }: { itemId: number; children: React.ReactNode }) {
  return (
    <a
      href={`https://markethunt.win/?item_id=${itemId}`}
      target="_blank"
      rel="noopener noreferrer"
      className="font-medium text-pink-700 underline underline-offset-2 hover:text-pink-900 dark:text-pink-300 dark:hover:text-pink-200"
    >
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function MarketCard({ itemId, series }: { itemId: number; series: PricePoint[] }) {
  const [range, setRange] = useState<RangeKey>('90d');
  const [showTable, setShowTable] = useState(false);

  const latest = series[series.length - 1];
  // Read once: the card is drawn after the prices arrive in the browser, so there's no server render to match.
  const [now] = useState(() => Date.now());
  const current = isCurrentPrice(latest.date, now);

  const selected = RANGES.find((option) => option.key === range)!;
  const window = useMemo(() => {
    if (!Number.isFinite(selected.days)) return series;
    const cutoff = latest.time - selected.days * DAY_MS;
    return series.filter((point) => point.time >= cutoff);
  }, [series, selected.days, latest.time]);

  // The trend figure covers the same span as the chart, so it changes with the range buttons.
  const start = window[0];
  const change = ((latest.price - start.price) / start.price) * 100;
  const up = change > 0;
  const period =
    latest.time - start.time === selected.days * DAY_MS ? selected.period : `since ${formatDate(start.date)}`;

  const high = window.reduce((best, point) => (point.price > best.price ? point : best), window[0]);
  const low = window.reduce((best, point) => (point.price < best.price ? point : best), window[0]);

  return (
    <div className={`mt-4 p-4 sm:p-5 ${HEADLINE_PANEL}`}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-3xl font-semibold text-zinc-900 tabular-nums dark:text-white">
            {formatGold(latest.price)}
            <span className="ml-1.5 text-base font-normal text-zinc-600 dark:text-zinc-400">gold</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            {!current ? (
              <span className="font-medium text-amber-800 dark:text-amber-300">
                Last traded {formatDate(latest.date)}
              </span>
            ) : window.length === 1 ? (
              <span className="text-(--muted)">Only one trading day in this range.</span>
            ) : change === 0 ? (
              <span className="text-(--muted)">Unchanged {period}</span>
            ) : (
              <span
                className={
                  up
                    ? 'font-medium text-emerald-700 dark:text-emerald-400'
                    : 'font-medium text-rose-700 dark:text-rose-400'
                }
              >
                <span aria-hidden="true">{up ? '▲' : '▼'}</span>
                <span className="sr-only">{up ? 'Up' : 'Down'}</span>{' '}
                {Math.abs(change) < 0.1
                  ? '<0.1'
                  : Math.abs(change).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                % {period}
              </span>
            )}
            {/* SUPER|brie+ priced in itself is always 1 SB; skip the noise. */}
            {latest.sb_price != null && Math.abs(latest.sb_price - 1) > 0.001 && (
              <span className="text-zinc-600 dark:text-zinc-400">{formatSb(latest.sb_price)} SUPER|brie+</span>
            )}
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div
            role="group"
            aria-label="Chart range"
            className="flex items-center gap-1 rounded-2xl p-0.5 ring-1 ring-zinc-200 dark:ring-zinc-800"
          >
            {RANGES.map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => setRange(option.key)}
                aria-pressed={range === option.key}
                className={`min-h-9 min-w-11 rounded-md px-3 text-sm font-medium transition ${
                  range === option.key
                    ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
          {high.price !== low.price && (
            <div className="text-right text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
              <div>
                High {formatCompact(high.price)} on {formatDate(high.date)}
              </div>
              <div>
                Low {formatCompact(low.price)} on {formatDate(low.date)}
              </div>
            </div>
          )}
        </div>
      </div>

      {window.length > 1 && (
        <div className="mt-4">
          <PriceChart key={range} series={window} />
        </div>
      )}

      {/* Hovering the chart reads out a day's price, which a keyboard or a screen reader can't do. The same days,
          newest first, as a table; its rows are only made once it's opened. */}
      <details className="mt-3" onToggle={(event) => setShowTable(event.currentTarget.open)}>
        <summary className="cursor-pointer py-1 text-sm font-medium text-zinc-700 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white">
          Show these prices as a table
        </summary>
        {showTable && (
          <ScrollRegion
            key={range}
            label="Daily prices"
            className="mt-2 max-h-72 overflow-auto rounded-xl ring-1 ring-zinc-200 focus-visible:outline-ring dark:ring-zinc-800"
          >
            <table className="w-full text-sm">
              <caption className="sr-only">Price and amount traded for each day in the chart</caption>
              <thead className="sticky top-0 bg-zinc-50 text-left text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Day
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">
                    Price
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">
                    Traded
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {[...window].reverse().map((point) => (
                  <tr key={point.date}>
                    <th scope="row" className="px-3 py-1.5 text-left font-normal text-zinc-700 dark:text-zinc-300">
                      {formatDate(point.date)}
                    </th>
                    <td className="px-3 py-1.5 text-right text-zinc-900 tabular-nums dark:text-zinc-100">
                      {formatGold(point.price)}
                    </td>
                    <td className="px-3 py-1.5 text-right text-zinc-600 tabular-nums dark:text-zinc-400">
                      {point.volume != null ? formatGold(point.volume) : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollRegion>
        )}
      </details>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-t border-zinc-100 pt-3 text-xs text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
        <span>
          <span className="block tabular-nums">
            {latest.volume != null && `${formatGold(latest.volume)} traded, `}as of {formatDate(latest.date)}
          </span>
        </span>
        <a
          href={`https://markethunt.win/?item_id=${itemId}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-medium text-pink-700 hover:text-pink-900 dark:text-pink-300 dark:hover:text-pink-200"
        >
          Price history on Markethunt
          <span className="sr-only"> (opens in a new tab)</span>
          <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
