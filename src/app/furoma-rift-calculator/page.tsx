import React from 'react';

import { Battery50Icon } from '@heroicons/react/20/solid';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import catchRateData from '@/data/generated/catch-rate.json';
import itemDrops from '@/data/generated/item-drops.json';
import type { RawCatchRateData } from '@/lib/catch-rate/data';

import { FuromaRiftCalculator } from './calculator';
import { TOAST_SHEET, ULVER_SHEET, furomaRiftData, pagodaLoot, type ItemDropper } from './data';

export default function FuromaRiftCalculatorPage() {
  // Read at build time; only the Furoma Rift's populations, the Rift weapons, and the Pagoda's drops reach the browser.
  const data = furomaRiftData(catchRateData as unknown as RawCatchRateData);
  const loot = pagodaLoot(itemDrops as unknown as Record<string, ItemDropper[]>);

  return (
    <div className="max-w-4xl">
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Furoma Rift calculator' }]}
      />
      <PageHeader
        icon={Battery50Icon}
        iconClassName="bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
        title="Furoma Rift calculator"
        description={
          <>
            Plan a cycle in the <PageLink href="/locations/furoma-rift">Furoma Rift</PageLink> Pagoda: pick your trap
            and a cheese for each battery level, and see the hunts, cheese, and{' '}
            <PageLink href="/items/rift-battery-piece-crafting-item">Battery Fragments</PageLink> it comes to, and
            whether the <PageLink href="/items/combat-energy-stat-item">Enerchi</PageLink> you bring back pays for the
            next charge. Ported from Toast&apos;s{' '}
            <PageLink href={TOAST_SHEET}>Furoma Rift Battery Calculator</PageLink> and Ulver&apos;s{' '}
            <PageLink href={ULVER_SHEET}>Furoma Rift Cycle Calculator</PageLink> spreadsheets.
          </>
        }
      />
      <FuromaRiftCalculator data={data} loot={loot} />
    </div>
  );
}
