'use client';

import React, { useMemo, useState } from 'react';

import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';
import { Input } from '@/components/ui/input';
import { itemPath, type Part } from '@/lib/crafting';
import {
  cheapestCosts,
  costTree,
  costTotals,
  inSuperBrie,
  routeLabel,
  type Cost,
  type EconomyData,
} from '@/lib/economy-cheese-cost';
import { loadEconomyData } from '@/lib/economy-client';
import { loadMarketSnapshot } from '@/lib/economy-market';
import { itemImageUrl } from '@/lib/image-urls';
import { useClientIndex } from '@/lib/use-client-index';
import { formatGold, formatNumber, formatSb } from '@/utils';
import styles from './reference.module.css';

function how(cost: Cost | undefined, data: EconomyData): string | undefined {
  if (!cost) return undefined;
  if (cost.source.kind === 'market') return 'Marketplace';
  if (cost.source.kind === 'route') return routeLabel(cost.source.route, data);
  return undefined;
}

/**
 * The ingredients a recipe needs, with what the hunter already has, what each missing one costs at the cheapest
 * of buying or crafting it, and a link to where to get it. Costs load with Markethunt's prices; until then the
 * list is the plain one.
 */
export function IngredientCosts({ parts, choices }: { parts: Part[]; choices: Record<string, string> }) {
  const { data: economy } = useClientIndex(loadEconomyData);
  const { data: market } = useClientIndex(loadMarketSnapshot);
  const prices = market?.prices ?? null;
  const costs = useMemo(() => {
    if (!economy) return;
    const asIs = new Set(Object.keys(choices).filter((type) => choices[type] === ''));
    return cheapestCosts(economy, { prices, asIs });
  }, [economy, prices, choices]);
  const [have, setHave] = useState<Record<string, string>>({});

  const lines = parts.map((part) => {
    const owned = Number(have[part.type] || 0);
    const missing = Math.max(0, part.quantity - (Number.isFinite(owned) ? owned : 0));
    const cost = costs?.get(part.type);
    const priced = cost && cost.source.kind !== 'farmed' && cost.source.kind !== 'free';
    const batch = priced && costs && missing ? costTree(part.type, missing, costs) : undefined;
    const extra = batch
      ? costTotals(batch).farmed.map(
          (entry) => formatNumber(entry.quantity) + ' ' + (economy?.items[entry.type]?.name ?? entry.type),
        )
      : [];
    return { part, missing, cost, batch, extra, gold: batch?.gold };
  });
  const total = lines.reduce((sum, line) => sum + (line.gold ?? 0), 0);
  const unpriced = lines.filter(
    (line) => line.missing > 0 && (line.gold === undefined || line.extra.length > 0),
  ).length;
  const sb = economy ? inSuperBrie(total, economy, prices) : undefined;

  return (
    <>
      <ul className={styles.materials}>
        {lines.map(({ part, missing, cost, batch, extra, gold }) => (
          <li key={part.type}>
            <GameImage src={itemImageUrl(part.type)} width={34} height={34} />
            <div className="min-w-0">
              <Link href={itemPath(part.type)}>{part.name}</Link>
              <Link className={styles.route} href={itemPath(part.type) + '#obtain'}>
                {part.source ?? 'Where to get it'}
              </Link>
              {costs && (
                <small className="block text-(--muted)">
                  {gold !== undefined
                    ? `${missing ? `${formatNumber(missing)} more: ${formatGold(gold)} gold` : 'You have enough'}${
                        missing && how(cost, economy!) ? ` (${how(cost, economy!)})` : ''
                      }`
                    : missing
                      ? `${formatNumber(missing)} more, no gold price`
                      : 'You have enough'}
                  {batch && batch.quantity > missing && ' · makes ' + formatNumber(batch.quantity)}
                  {extra.length > 0 && ' · also needs ' + extra.join(', ')}
                </small>
              )}
            </div>
            <span className="ml-auto flex shrink-0 flex-col items-end gap-1">
              <b>× {formatNumber(part.quantity)}</b>
              {costs && (
                <label className="flex items-center gap-1.5 text-xs text-(--muted)">
                  Have
                  <Input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    className="h-8 w-20 text-right"
                    aria-label={`${part.name} you have`}
                    value={have[part.type] ?? ''}
                    placeholder="0"
                    onChange={(event) => {
                      const digits = event.target.value.replace(/[\s,]/g, '');
                      if (/^\d{0,9}$/.test(digits)) setHave({ ...have, [part.type]: digits });
                    }}
                  />
                </label>
              )}
            </span>
          </li>
        ))}
      </ul>
      {costs && (
        <p role="status">
          <b>{formatGold(total)} gold</b>
          {sb !== undefined && <> ({formatSb(sb)} SUPER|brie+)</>} for what’s missing. Whole batches priced from{' '}
          {market?.date ? 'shops and Markethunt' : 'shops'}.
          {unpriced > 0 && (
            <>
              {' '}
              {unpriced === 1 ? 'One ingredient has' : `${formatNumber(unpriced)} ingredients have`} unpriced
              requirements excluded from this total.
            </>
          )}
        </p>
      )}
    </>
  );
}
