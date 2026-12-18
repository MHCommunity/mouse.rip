import React from 'react';

import { toolArt } from '@/components/field-guide/tools';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import { getCatchRateData, getItemDrops, getSetupLoot } from '@/lib/game-data';

import { FuromaRiftCalculator } from './calculator';
import { LOCATION, TOAST_SHEET, ULVER_SHEET, furomaRiftData, pagodaLoot, trainingGroundsEnerchi } from './data';

export default function FuromaRiftCalculatorPage() {
  // Read at build time; only the Furoma Rift's populations, the Rift weapons, and the Pagoda's drops reach the browser.
  const data = furomaRiftData(getCatchRateData());
  const loot = pagodaLoot(getItemDrops);
  const enerchi = trainingGroundsEnerchi(getSetupLoot(LOCATION));

  return (
    <>
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Furoma Rift calculator' }]}
      />
      <PageHeader
        image={toolArt['furoma-rift-calculator']}
        title="Furoma Rift calculator"
        description={
          <>
            Estimate <PageLink href="/items/rift-battery-piece-crafting-item">Battery Fragments</PageLink> per Pagoda
            run and the <PageLink href="/items/combat-energy-stat-item">Enerchi</PageLink> needed to recharge.
          </>
        }
      />
      <FuromaRiftCalculator data={data} loot={loot} enerchi={enerchi} />
      <footer className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-(--muted)">
        <PageLink href="/locations/furoma-rift">Mice and loot</PageLink>
        <span>
          Based on Toast’s <PageLink href={TOAST_SHEET}>Furoma Rift Battery Calculator</PageLink> and Ulver’s{' '}
          <PageLink href={ULVER_SHEET}>Furoma Rift Cycle Calculator</PageLink>
        </span>
      </footer>
    </>
  );
}
