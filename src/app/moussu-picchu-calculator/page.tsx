import React from 'react';

import { CloudIcon } from '@heroicons/react/20/solid';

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
    <div className="max-w-4xl">
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Moussu Picchu calculator' }]}
      />
      <PageHeader
        icon={CloudIcon}
        iconClassName="bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300"
        title="Moussu Picchu calculator"
        description={
          <>
            Plan a run for <PageLink href={itemHref('dragon_scale_crafting_item')}>Dragon Scales</PageLink> in{' '}
            <PageLink href="/locations/moussu-picchu">Moussu Picchu</PageLink>: collect both vines, even out wind and
            rain, then hunt <PageLink href={itemHref('dragonvine_cheese')}>Dragonvine Cheese</PageLink> up to Storm max.
            Pick your traps and what you have, and see how many hunts each step takes. Ported from chro&apos;s Moussu
            Picchu Calculator spreadsheet.
          </>
        }
      />
      <MoussuPicchuCalculator data={data} loot={loot} />
    </div>
  );
}
