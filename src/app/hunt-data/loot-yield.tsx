'use client';

import React, { useCallback, useMemo, useState } from 'react';
import { HunterTrapFields, useLazyCatalog } from '@/components/hunter-trap-fields';
import { Link } from '@/components/site-link';
import type { Catalog } from '@/lib/catch-rate/data';
import { percent } from '@/lib/catch-rate/percent';
import { EMPTY_TRAP, isCompleteTrap, setupAt } from '@/lib/hunter-trap';
import { bestPerLocation, formatPerHunt, rankSpots, type FarmingData } from '@/lib/item-farming-plan';
import { useClientIndex } from '@/lib/use-client-index';
import { formatCount } from '@/utils';

export function LootYield({ slug }: { slug: string }) {
  const [open, setOpen] = useState(false);
  const [trap, setTrap] = useState(EMPTY_TRAP);
  const catalog = useLazyCatalog(open);
  if (slug === 'bland-queso-cheese')
    return (
      <p>
        For steady Bland Queso production, use the <Link href="/queso-pump-calculator">Queso pump calculator</Link>.
      </p>
    );
  return (
    <details className="rounded-lg border p-4" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer font-semibold">Compare drops per hunt with my trap</summary>
      {open && (
        <div className="mt-4 max-w-3xl space-y-4">
          {catalog.data ? (
            <>
              <HunterTrapFields catalog={catalog.data} trap={trap} onChange={setTrap} />
              <YieldResults key={slug} slug={slug} trap={trap} catalog={catalog.data} />
            </>
          ) : catalog.failed ? (
            <button type="button" onClick={catalog.retry}>
              Retry loading trap data
            </button>
          ) : (
            <p role="status">Loading trap data…</p>
          )}
        </div>
      )}
    </details>
  );
}

function YieldResults({ slug, trap, catalog }: { slug: string; trap: typeof EMPTY_TRAP; catalog: Catalog }) {
  const load = useCallback(async (): Promise<FarmingData | false> => {
    const response = await fetch('/loot-drops/data/' + encodeURIComponent(slug));
    if (response.status === 404) return false;
    if (!response.ok) throw new Error('Could not load drops');
    return response.json();
  }, [slug]);
  const { data, failed, retry } = useClientIndex(load);
  const spots = useMemo(
    () =>
      data && isCompleteTrap(trap)
        ? bestPerLocation(
            rankSpots(catalog, setupAt(trap, { location: '', stage: '-', cheese: '' }), data, { otherCharms: false }),
          ).slice(0, 5)
        : [],
    [data, trap, catalog],
  );
  if (failed)
    return (
      <button type="button" onClick={retry}>
        Retry loading drops
      </button>
    );
  if (data === false) return <p>No matching attraction samples for this item.</p>;
  if (!isCompleteTrap(trap)) return null;
  if (!data) return <p role="status">Loading drops…</p>;
  if (!spots.length) return <p>No recorded drops match this trap and charm.</p>;
  return (
    <>
      <p className="text-sm">
        Long-run averages for {data.item.name} using all-time samples, regardless of the period below. Rare bundles can
        take many hunts to drop. Small samples come last.
      </p>
      <ol className="space-y-3">
        {spots.map(({ spot }) => (
          <li key={spot.location}>
            <Link href={spot.href}>
              {spot.locationName}
              {spot.stage !== '-' && ' · ' + spot.stage} · {spot.cheeseName}
              {spot.charmName && ' · ' + spot.charmName}
            </Link>
            {spot.closed && ' (closed)'} <strong>{formatPerHunt(spot.perHunt)} per hunt</strong>
            <details className="mt-1 text-sm text-muted-foreground">
              <summary className="cursor-pointer">
                {spot.sample ? formatCount(spot.sample, 'hunt') : 'Unknown sample'} ·{' '}
                {formatCount(spot.mice.length, 'mouse', 'mice')}
                {(spot.fewHunts || spot.fewCatches) && ' · small sample'}
              </summary>
              <ul className="mt-1 space-y-1">
                {spot.mice.map((mouse) => (
                  <li key={mouse.type}>
                    {mouse.name} · {percent(mouse.attraction * 100, 2)} attraction × {percent(mouse.catchRate * 100, 2)}{' '}
                    catch × {percent(mouse.chance * 100, 2)} drop chance × {formatPerHunt(mouse.quantity)} per drop (
                    {formatCount(mouse.catches, 'catch', 'catches')}
                    {mouse.pooled && ' across locations'})
                  </li>
                ))}
              </ul>
            </details>
          </li>
        ))}
      </ol>
    </>
  );
}
