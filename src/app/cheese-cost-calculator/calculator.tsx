'use client';

import clsx from 'clsx';
import { useSearchParams } from 'next/navigation';
import React, { useMemo, useState } from 'react';

import { Announce } from '@/components/announce';
import { Metrics, hintClasses, labelClasses } from '@/components/field-guide/calculator';
import styles from '@/components/field-guide/calculator.module.css';
import { JumpToResults } from '@/components/field-guide/jump-to-results';
import { GameImage } from '@/components/game-image';
import { ItemPicker } from '@/components/item-picker';
import { Link } from '@/components/site-link';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { itemPath } from '@/lib/crafting';
import {
  cheapestCosts,
  costTotals,
  costTree,
  inSuperBrie,
  priceableBaits,
  routeGold,
  routeLabel,
  bestRoutes,
  type CostNode,
  type EconomyData,
} from '@/lib/economy-cheese-cost';
import { loadMarketSnapshot } from '@/lib/economy-market';
import { itemImageUrl } from '@/lib/image-urls';
import { formatPriceDate } from '@/lib/market-history';
import { replaceQuery } from '@/lib/replace-query';
import { useClientIndex } from '@/lib/use-client-index';
import { formatGold, formatSb } from '@/utils';

import { DEFAULT_CHEESE, MAX_QUANTITY, readCostQuery, writeCostQuery, type CostQuery } from './query';

/** Quantities of a piece or less, such as a third of a recipe batch, keep two decimals. */
function amount(value: number): string {
  return value.toLocaleString('en-US', { maximumFractionDigits: value < 10 ? 2 : 0 });
}

export function CheeseCostFromUrl({ data }: { data: EconomyData }) {
  const params = useSearchParams();
  return (
    <CheeseCostCalculator data={data} initial={readCostQuery(new URLSearchParams(params.toString()), data)} syncUrl />
  );
}

export function CheeseCostCalculator({
  data,
  initial = { cheese: DEFAULT_CHEESE, quantity: '1', title: '', free: [] },
  syncUrl = false,
}: {
  data: EconomyData;
  initial?: CostQuery;
  /** Off for the prerendered fallback, which mustn't rewrite a link it couldn't read. */
  syncUrl?: boolean;
}) {
  const [query, setQuery] = useState(initial);
  const update = (changes: Partial<CostQuery>) => {
    const next = { ...query, ...changes };
    setQuery(next);
    if (syncUrl) replaceQuery(writeCostQuery(next));
  };
  const { data: market, failed, retry } = useClientIndex(loadMarketSnapshot);
  const prices = market?.prices ?? null;
  const free = useMemo(() => new Set(query.free), [query.free]);
  const costs = useMemo(
    () => cheapestCosts(data, { prices, title: query.title, free }),
    [data, prices, query.title, free],
  );
  const options = useMemo(
    () =>
      priceableBaits(data).map((item) => ({
        value: item.type,
        name: item.name,
        image: itemImageUrl(item.type),
        aliases: item.name.replace('SUPER|brie+', 'SB'),
      })),
    [data],
  );

  const quantity = Number(query.quantity);
  const validQuantity = /^\d+$/.test(query.quantity) && quantity >= 1 && quantity <= MAX_QUANTITY;
  const item = data.items[query.cheese];
  const tree = item && validQuantity ? costTree(item.type, quantity, costs) : undefined;
  const totals = tree && costTotals(tree);
  const perPiece = item ? (costs.get(item.type)?.gold ?? 0) : 0;
  const sb = tree && inSuperBrie(tree.gold, data, prices);
  const toggleFree = (type: string) =>
    update({ free: free.has(type) ? query.free.filter((entry) => entry !== type) : [...query.free, type] });

  return (
    <div className={styles.split}>
      <form
        className={clsx(styles.panel, 'space-y-4')}
        aria-label="Cheese and amount"
        onSubmit={(e) => e.preventDefault()}
      >
        <ItemPicker
          required
          label="Cheese"
          options={options}
          value={query.cheese}
          onChange={(cheese) => update({ cheese })}
        />
        <div className="grid grid-cols-2 gap-3">
          <label className={labelClasses}>
            Pieces
            <Input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={query.quantity}
              aria-invalid={!validQuantity}
              aria-describedby={validQuantity ? undefined : 'quantity-error'}
              onChange={(event) => update({ quantity: event.target.value.replace(/[\s,]/g, '') })}
            />
          </label>
          <label className={labelClasses}>
            Your title
            <NativeSelect value={query.title} onChange={(event) => update({ title: event.target.value })}>
              <option value="">Any title</option>
              {data.titles.map((title) => (
                <option key={title.id} value={title.id}>
                  {title.name}
                </option>
              ))}
            </NativeSelect>
          </label>
        </div>
        {!validQuantity && (
          <p id="quantity-error" role="alert" className="text-xs text-destructive">
            Enter a whole number from 1 to {formatGold(MAX_QUANTITY)}.
          </p>
        )}
        <p className={hintClasses}>Potions brew more pieces at higher titles.</p>
        <PriceStatus date={market?.date} loading={!market && !failed} failed={failed} retry={retry} />
        {query.free.length > 0 && (
          <div className="text-sm">
            <p className="font-medium">Counted as free</p>
            <ul className="mt-1 flex flex-wrap gap-2">
              {query.free.map((type) => (
                <li key={type}>
                  <button
                    type="button"
                    className="rounded-full px-2.5 py-1 text-xs ring-1 ring-(--field-edge) hover:bg-(--blush)"
                    onClick={() => toggleFree(type)}
                  >
                    {data.items[type]?.name ?? type} <span aria-hidden="true">×</span>
                    <span className="sr-only"> (count its cost again)</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {tree && <JumpToResults target="results" label={formatGold(tree.gold) + ' gold'} />}
      </form>

      <section
        id="results"
        tabIndex={-1}
        className={clsx(styles.panel, 'min-w-0 scroll-mt-4')}
        aria-labelledby="cost-heading"
      >
        <h2 id="cost-heading" className={styles.subheading}>
          {item && validQuantity ? `${amount(quantity)} ${item.name}` : 'Cost'}
        </h2>
        <Announce>{tree && item ? `${formatGold(tree.gold)} gold for ${amount(quantity)} ${item.name}.` : ''}</Announce>
        {!item ? (
          <p className="mt-3 text-sm">Pick a cheese to see what it costs.</p>
        ) : !tree || !totals ? null : (
          <div className="mt-3 space-y-5 text-sm">
            <Metrics
              items={[
                ['Gold', formatGold(tree.gold)],
                ...(sb !== undefined ? ([['SUPER|brie+', formatSb(sb)]] as [string, string][]) : []),
                ['Per piece', formatGold(perPiece)],
              ]}
            />
            <Route node={tree} data={data} />
            <Breakdown tree={tree} data={data} free={free} onToggle={toggleFree} />
            <Shopping totals={totals} data={data} />
            <Alternatives type={item.type} data={data} costs={costs} title={query.title} prices={prices} />
            <p className={hintClasses}>
              Shop prices come from the game. Marketplace prices are Markethunt’s latest, without the listing fee.
              Recipes make whole batches, so you may make a few pieces more than you need.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

function PriceStatus({
  date,
  loading,
  failed,
  retry,
}: {
  date?: string;
  loading: boolean;
  failed: boolean;
  retry: () => void;
}) {
  if (date) return <p className={hintClasses}>Marketplace prices from Markethunt, {formatPriceDate(date)}.</p>;
  if (loading) return <p className={hintClasses}>Loading Markethunt prices. Until then, only shop gold counts.</p>;
  if (!failed) return null;
  return (
    <p role="alert" className={hintClasses}>
      Couldn’t load Markethunt prices, so only shop gold counts.{' '}
      <button type="button" className="font-medium text-(--plum) underline underline-offset-2" onClick={retry}>
        Try again
      </button>
    </p>
  );
}

function howLabel(node: CostNode, data: EconomyData): string {
  const { source } = node;
  if (source.kind === 'market') return 'Buy at the Marketplace';
  if (source.kind === 'free') return 'Counted as free';
  if (source.kind === 'farmed') return 'No gold price';
  return routeLabel(source.route, data);
}

/** The cheapest way, in a sentence. */
function Route({ node, data }: { node: CostNode; data: EconomyData }) {
  return (
    <p>
      Cheapest way: <strong className="font-semibold">{howLabel(node, data)}</strong>.
    </p>
  );
}

function ItemName({ type, data }: { type: string; data: EconomyData }) {
  const name = data.items[type]?.name ?? type;
  return (
    <Link href={itemPath(type)} className="inline-flex min-w-0 items-center gap-2 font-medium row-link">
      <GameImage src={itemImageUrl(type)} width={24} height={24} className="size-6 shrink-0 rounded" />
      <span className="min-w-0">{name}</span>
    </Link>
  );
}

function Breakdown({
  tree,
  data,
  free,
  onToggle,
}: {
  tree: CostNode;
  data: EconomyData;
  free: ReadonlySet<string>;
  onToggle: (type: string) => void;
}) {
  if (tree.children.length === 0) return null;
  return (
    <div>
      <h3 className="font-semibold text-zinc-950 dark:text-white">Step by step</h3>
      <ul className="mt-2 space-y-2">
        {tree.children.map((child, index) => (
          <BreakdownNode key={child.type + index} node={child} data={data} free={free} onToggle={onToggle} depth={0} />
        ))}
      </ul>
    </div>
  );
}

function BreakdownNode({
  node,
  data,
  free,
  onToggle,
  depth,
}: {
  node: CostNode;
  data: EconomyData;
  free: ReadonlySet<string>;
  onToggle: (type: string) => void;
  depth: number;
}) {
  const name = data.items[node.type]?.name ?? node.type;
  return (
    <li style={{ paddingInlineStart: Math.min(depth, 3) * 14 }}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="flex min-w-0 items-center gap-2">
          <ItemName type={node.type} data={data} />
          <span className="text-(--muted) tabular-nums">× {amount(node.quantity)}</span>
        </span>
        <span className="tabular-nums">{node.source.kind === 'farmed' ? '' : formatGold(node.gold) + ' gold'}</span>
      </div>
      <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-(--muted)">
        <span>{howLabel(node, data)}</span>
        {node.source.kind === 'farmed' && (
          <Link href={itemPath(node.type) + '#obtain'} className="underline underline-offset-2">
            Where to get it
          </Link>
        )}
        <button
          type="button"
          className="underline underline-offset-2"
          aria-label={free.has(node.type) ? `Count the cost of ${name} again` : `Count ${name} as free`}
          onClick={() => onToggle(node.type)}
        >
          {free.has(node.type) ? 'Count its cost' : 'I have these'}
        </button>
      </div>
      {node.children.length > 0 && (
        <ul className="mt-2 space-y-2 border-l border-(--line) pl-2">
          {node.children.map((child, index) => (
            <BreakdownNode
              key={child.type + index}
              node={child}
              data={data}
              free={free}
              onToggle={onToggle}
              depth={depth + 1}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

function Shopping({ totals, data }: { totals: ReturnType<typeof costTotals>; data: EconomyData }) {
  return (
    <div className="space-y-3">
      {totals.bought.length + totals.shopGold + totals.potionGold > 0 && (
        <div>
          <h3 className="font-semibold text-zinc-950 dark:text-white">What to buy</h3>
          {totals.bought.length > 0 && (
            <ul className="mt-2 divide-y divide-(--line)">
              {totals.bought.map((entry) => (
                <li key={entry.type} className="flex items-center justify-between gap-3 py-1.5">
                  <span className="flex min-w-0 items-center gap-2">
                    <ItemName type={entry.type} data={data} />
                    <span className="text-(--muted) tabular-nums">× {amount(entry.quantity)}</span>
                  </span>
                  <span className="text-right tabular-nums">
                    {formatGold(entry.gold)} gold
                    <span className="block text-xs text-(--muted)">
                      {entry.source === 'market' ? 'Marketplace' : 'Shop'}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {totals.shopGold > 0 && (
            <p className="mt-1 text-(--muted)">
              Plus {formatGold(totals.shopGold)} gold for shop items that also take other items.
            </p>
          )}
          {totals.potionGold > 0 && (
            <p className="mt-1 text-(--muted)">Plus {formatGold(totals.potionGold)} gold to use potions.</p>
          )}
        </div>
      )}
      {totals.farmed.length > 0 && (
        <div>
          <h3 className="font-semibold text-zinc-950 dark:text-white">No gold price</h3>
          <p className="mt-1 text-(--muted)">
            These only come from hunting, chests, or events, so the total leaves them out.
          </p>
          <ul className="mt-2 divide-y divide-(--line)">
            {totals.farmed.map((entry) => (
              <li key={entry.type} className="flex items-center justify-between gap-3 py-1.5">
                <span className="flex min-w-0 items-center gap-2">
                  <ItemName type={entry.type} data={data} />
                  <span className="text-(--muted) tabular-nums">× {amount(entry.quantity)}</span>
                </span>
                <Link href={itemPath(entry.type) + '#obtain'} className="shrink-0 text-xs underline underline-offset-2">
                  Where to get it
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Alternatives({
  type,
  data,
  costs,
  title,
  prices,
}: {
  type: string;
  data: EconomyData;
  costs: ReturnType<typeof cheapestCosts>;
  title: string;
  prices: ReadonlyMap<number, number> | null;
}) {
  const item = data.items[type];
  const market = item.tradable ? prices?.get(item.id) : undefined;
  const routes = bestRoutes(data, type, title)
    .map((route) => ({ label: routeLabel(route, data), gold: routeGold(route, costs), route }))
    .sort((a, b) => a.gold - b.gold);
  if (routes.length + (market ? 1 : 0) < 2) return null;
  return (
    <div>
      <h3 className="font-semibold text-zinc-950 dark:text-white">Every way to get it</h3>
      <ul className="mt-2 divide-y divide-(--line)">
        {market !== undefined && (
          <li className="flex justify-between gap-3 py-1.5">
            <span>Buy at the Marketplace</span>
            <span className="tabular-nums">{formatGold(market)} gold each</span>
          </li>
        )}
        {routes.map(({ label, gold, route }, index) => (
          <li key={index} className="flex justify-between gap-3 py-1.5">
            <span>
              {label}
              {route.parts.some((part) => costs.get(part.type)?.source.kind === 'farmed') && (
                <span className="block text-xs text-(--muted)">Needs items with no gold price</span>
              )}
            </span>
            <span className="shrink-0 tabular-nums">{formatGold(gold)} gold each</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
