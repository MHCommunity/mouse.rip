'use client';

import { useMemo } from 'react';

import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';
import { Input } from '@/components/ui/input';
import { itemPath, type Part } from '@/lib/crafting';
import { cheapestCosts, costTree, costTotals, inSuperBrie, routeLabel } from '@/lib/economy-cheese-cost';
import { loadEconomyData } from '@/lib/economy-client';
import { loadMarketSnapshot } from '@/lib/economy-market';
import { itemImageUrl } from '@/lib/image-urls';
import { useClientIndex } from '@/lib/use-client-index';
import { useWholeNumbers, WHOLE_NUMBERS_ONLY } from '@/lib/whole-number';
import { formatCount, formatGold, formatNumber, formatSb } from '@/utils';
import styles from './reference.module.css';

type Stock = Record<string, string>;

export function IngredientCosts({
  parts,
  choices,
  have,
  setHave,
}: {
  parts: Part[];
  choices: Record<string, string>;
  have: Stock;
  setHave: (values: Stock) => void;
}) {
  const { accept, refused } = useWholeNumbers();
  const { data: economy } = useClientIndex(loadEconomyData);
  const { data: market } = useClientIndex(loadMarketSnapshot);
  const prices = market?.prices ?? null;
  const costs = useMemo(() => {
    if (!economy) return;
    const asIs = new Set(Object.keys(choices).filter((type) => choices[type] === ''));
    return cheapestCosts(economy, { prices, asIs });
  }, [economy, prices, choices]);

  const lines = parts.map((part) => {
    const missing = Math.max(0, part.quantity - Number(have[part.type] || 0));
    const cost = costs?.get(part.type);
    const priced = cost && cost.source.kind !== 'farmed' && cost.source.kind !== 'free';
    const batch = priced && costs && missing ? costTree(part.type, missing, costs) : undefined;
    const extra = batch
      ? costTotals(batch).farmed.map(
          (entry) => formatNumber(entry.quantity) + ' ' + (economy?.items[entry.type]?.name ?? entry.type),
        )
      : [];
    const route = batch?.source;
    const buy =
      route?.kind === 'market'
        ? 'Marketplace'
        : route?.kind === 'route' && economy
          ? routeLabel(route.route, economy)
          : undefined;
    const source = part.area ?? buy ?? part.source ?? 'Where to get it';
    const href = itemPath(part.type) + (!part.area && route?.kind === 'market' ? '#marketplace' : '#obtain');
    const gold = batch && (batch.gold || !extra.length) ? [formatGold(batch.gold) + ' gold'] : [];
    const price = batch ? [...gold, ...extra].join(' + ') : 'No gold price';
    const alternative =
      part.area && route?.kind === 'route' && route.route.kind === 'shop'
        ? `Or ${price} at ${route.route.shopName}`
        : part.area && buy
          ? `Or ${buy} (${price})`
          : undefined;
    return { part, missing, source, href, batch, extra, price: alternative ?? price };
  });
  const total = lines.reduce((sum, line) => sum + (line.batch?.gold ?? 0), 0);
  const unpriced = lines.reduce((sum, line) => sum + (line.batch ? line.extra.length : Number(line.missing > 0)), 0);
  const sb = economy ? inSuperBrie(total, economy, prices) : undefined;

  return (
    <>
      <ul className={styles.materials}>
        {lines.map(({ part, missing, source, href, batch, price }) => (
          <li key={part.type}>
            <GameImage src={itemImageUrl(part.type)} width={34} height={34} />
            <div className="min-w-0">
              <Link href={itemPath(part.type)}>{part.name}</Link>
              {missing > 0 && (
                <Link className={styles.route} href={href}>
                  {source}
                </Link>
              )}
              {costs && (
                <small className="block text-(--muted)">
                  {!missing ? (
                    'You have enough'
                  ) : (
                    <>
                      {missing < part.quantity && `Need ${formatNumber(missing)} more. `}
                      {price}
                      {batch && batch.quantity > missing && ', makes ' + formatNumber(batch.quantity)}
                    </>
                  )}
                </small>
              )}
            </div>
            <span className={styles.stock}>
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
                    onChange={(event) =>
                      accept(event.target.value, (digits) => {
                        if (digits.length <= 9) setHave({ ...have, [part.type]: digits });
                      })
                    }
                  />
                </label>
              )}
            </span>
          </li>
        ))}
      </ul>
      {refused && <p role="alert">{WHOLE_NUMBERS_ONLY}</p>}
      {costs && (
        <p role="status">
          {lines.every((line) => !line.missing) ? (
            'You have all the ingredients.'
          ) : !total && unpriced ? (
            'No gold price for the remaining ingredients.'
          ) : (
            <>
              <b>{formatGold(total)} gold</b>
              {sb !== undefined && <> ({formatSb(sb)} SUPER|brie+)</>}
              {unpriced > 0 && <> + {formatCount(unpriced, 'ingredient')} without a gold price</>}
              <small className="block text-(--muted)">
                Whole batches at {market?.date ? 'shop and Marketplace prices' : 'shop prices'}.
              </small>
            </>
          )}
        </p>
      )}
    </>
  );
}
