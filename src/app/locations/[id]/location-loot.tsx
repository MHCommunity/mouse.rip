import React from 'react';

import { SectionHeading } from '@/components/section-heading';
import { lootReference } from '@/lib/economy-location-loot';
import type { LocationLootRow } from '@/types';
import { formatNumber } from '@/utils';

import { LootTable } from './loot-table';

/**
 * What the mice that live here drop. Each item shows the resident mouse most
 * likely to drop it; event and site-wide drops are filtered out when the data
 * is built (see scripts/update-data.js). The gold a hunt uses the location's
 * most hunted cheese, and fills in once Markethunt's prices arrive.
 */
export function LocationLoot({ rows }: { rows: LocationLootRow[] }) {
  if (rows.length === 0) return null;
  const reference = lootReference(rows);
  const setup =
    reference &&
    `${reference.cheese}${reference.stage !== '-' ? ` in ${reference.stage}` : ''}${
      reference.sample ? ` (the most hunted setup here, ${formatNumber(reference.sample)} hunts)` : ''
    }`;

  return (
    <section className="mt-10">
      <SectionHeading>Loot found here</SectionHeading>
      <p className="mt-1 max-w-prose text-sm text-zinc-600 dark:text-zinc-400">Excludes event and site-wide drops.</p>
      <div className="mt-4">
        <LootTable rows={rows} perHunt={reference?.perHunt} reference={setup} />
      </div>
    </section>
  );
}
