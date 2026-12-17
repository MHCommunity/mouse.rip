import React from 'react';

import { toolArt } from '@/components/field-guide/tools';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import { getCatchRateData, getSetupLoot } from '@/lib/game-data';

import { MoussuPicchuCalculator } from './calculator';
import { LOCATION, moussuPicchuData, moussuPicchuLoot } from './data';

const itemHref = (type: string) => `/items/${type.replaceAll('_', '-')}`;

export default function MoussuPicchuCalculatorPage() {
  // Read at build time; only Moussu Picchu's populations and the gear to pick reach the browser.
  const data = moussuPicchuData(getCatchRateData());
  const loot = moussuPicchuLoot(getSetupLoot(LOCATION));

  return (
    <>
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Moussu Picchu calculator' }]}
      />
      <PageHeader
        image={toolArt['moussu-picchu-calculator']}
        title="Moussu Picchu calculator"
        description={
          <>
            Estimate the hunts and <PageLink href={itemHref('dragonvine_cheese')}>Dragonvine Cheese</PageLink> needed
            for your <PageLink href={itemHref('dragon_scale_crafting_item')}>Dragon Scale</PageLink> goal.
          </>
        }
      />
      <MoussuPicchuCalculator data={data} loot={loot} />
      <footer className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-(--muted)">
        <PageLink href="/locations/moussu-picchu">Mice and loot</PageLink>
        <span>Based on chro’s Moussu Picchu Calculator spreadsheet.</span>
      </footer>
    </>
  );
}
