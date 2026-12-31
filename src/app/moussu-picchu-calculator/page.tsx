import React from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { pageIcons } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import { getCatchRateData, getSetupLoot } from '@/lib/game-data';

import { MoussuPicchuCalculator } from './calculator';
import { LOCATION, moussuPicchuData, moussuPicchuLoot } from './data';

export default function MoussuPicchuCalculatorPage() {
  // Read at build time; only Moussu Picchu's populations and the gear to pick reach the browser.
  const data = moussuPicchuData(getCatchRateData());
  const loot = moussuPicchuLoot(getSetupLoot(LOCATION));

  return (
    <>
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Moussu Picchu calculator' }]}
      />
      <PageHeader {...pageIcons['/moussu-picchu-calculator']} title="Moussu Picchu calculator" />
      <MoussuPicchuCalculator data={data} loot={loot} />
      <footer className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-(--muted)">
        <PageLink href="/guides/moussu-picchu">Moussu Picchu guide</PageLink>
        <PageLink href="/locations/moussu-picchu">Mice and loot</PageLink>
        <span>Based on chro’s Moussu Picchu Calculator</span>
      </footer>
    </>
  );
}
