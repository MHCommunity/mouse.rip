'use client';

import React, { useCallback, useMemo, useState } from 'react';
import { HunterTrapFields, useLazyCatalog } from '@/components/hunter-trap-fields';
import { Link } from '@/components/site-link';
import type { Catalog } from '@/lib/catch-rate/data';
import { percent } from '@/lib/catch-rate/percent';
import { isCompleteTrap, setupAt, trapFromQuery, trapToQuery, type HunterTrap } from '@/lib/hunter-trap';
import { bestPerLocation, formatPerHunt, rankSpots, type FarmingData } from '@/lib/item-farming-plan';
import { replaceQuery } from '@/lib/replace-query';
import { useClientIndex } from '@/lib/use-client-index';
import { formatCount } from '@/utils';

export function LootYield({ slug, initialTrap }: { slug?: string; initialTrap: string }) {
  const [open, setOpen] = useState(Boolean(initialTrap));
  const [trap, setTrap] = useState(() => trapFromQuery(initialTrap));
  const pump = slug === 'bland-queso-cheese';
  const catalog = useLazyCatalog(open && !!slug && !pump);

  // Share the active comparison. Closing it keeps the inputs here but removes them from the link.
  function update(expanded: boolean, next: HunterTrap) {
    setOpen(expanded);
    setTrap(next);
    const params = new URLSearchParams(window.location.search);
    const query = expanded ? trapToQuery(next) : '';
    if (query) params.set('trap', query);
    else params.delete('trap');
    replaceQuery(params);
  }

  if (!slug) return null;
  if (pump)
    return (
      <p>
        For Bland Queso, use the <Link href="/queso-pump-calculator">Queso pump calculator</Link>.
      </p>
    );
  return (
    <details className="rounded-lg border p-4" open={open} onToggle={(event) => update(event.currentTarget.open, trap)}>
      <summary className="cursor-pointer font-semibold">Compare drops per hunt with my trap</summary>
      {open && (
        <div className="mt-4 max-w-3xl space-y-4">
          {catalog.data ? (
            <>
              <HunterTrapFields catalog={catalog.data} trap={trap} onChange={(next) => update(true, next)} />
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

function YieldResults({ slug, trap, catalog }: { slug: string; trap: HunterTrap; catalog: Catalog }) {
  const load = useCallback(async (): Promise<FarmingData | false> => {
    const response = await fetch('/loot-drops/data/' + encodeURIComponent(slug));
    if (response.status === 404) return false;
    if (!response.ok) throw new Error('Could not load drops');
    return response.json();
  }, [slug]);
  const { data, failed, retry } = useClientIndex(load);
  const comparison = useMemo(
    () =>
      data && isCompleteTrap(trap)
        ? rankSpots(catalog, setupAt(trap, { location: '', stage: '-', cheese: '' }), data, { otherCharms: false })
        : undefined,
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
  if (!comparison) return null;
  const spots = bestPerLocation(comparison.spots).slice(0, 5);
  if (!spots.length)
    return (
      <p role="status">
        {comparison.matched
          ? 'No catches predicted for the mice that drop this item. Try a different trap.'
          : 'No recorded drops match this trap and charm.'}
      </p>
    );
  return (
    <>
      <p className="text-sm">
        Long-run averages for {data.item.name} always use all-time drops. Rare bundles can take many hunts. Small or
        unknown samples rank last.
      </p>
      <ol className="space-y-3">
        {spots.map(({ spot }) => (
          <li key={spot.location}>
            <Link href={spot.href}>
              {spot.locationName}
              {spot.stage !== '-' && ', ' + spot.stage}, {spot.cheeseName}
              {spot.charmName && ', ' + spot.charmName}
            </Link>
            {spot.closed && ' (closed)'} <strong>{formatPerHunt(spot.perHunt)} per hunt</strong>
            <details className="mt-1 text-sm text-muted-foreground">
              <summary className="cursor-pointer">
                {spot.source === 'mhct' ? 'MHCT' : 'MH-Tools'}{' '}
                {spot.sample ? formatCount(spot.sample, 'attraction') : 'sample size unknown'}, {spot.mice[0].name}{' '}
                {spot.dropCatches ? formatCount(spot.dropCatches, 'catch', 'catches') : 'catch count unknown'}
                {spot.mice[0].pooled && ' across locations'}
                {(spot.fewHunts || spot.fewCatches) && ', small sample'}
              </summary>
              <ul className="mt-1 space-y-1">
                {spot.mice.map((mouse) => (
                  <li key={mouse.type}>
                    {mouse.name}, {percent(mouse.attraction * 100, 2)} visit per hunt ×{' '}
                    {percent(mouse.catchRate * 100, 2)} catch per visit × {percent(mouse.chance * 100, 2)} drop chance ×{' '}
                    {formatPerHunt(mouse.quantity)} per drop (
                    {mouse.catches ? formatCount(mouse.catches, 'catch', 'catches') : 'catch count unknown'}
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
