import React from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import sunkenCityLoot from '@/data/generated/sunken-city-loot.json';
import { getCatchRateData } from '@/lib/game-data';
import type { SetupLoot } from '@/types';

import { SunkenCityCalculator } from './calculator';
import { sunkenCityData, zoneLoot } from './data';
import { pageIcons } from '@/components/page-icons';

export default function SunkenCityCalculatorPage() {
  // Read at build time; only the Sunken City's dive populations, the Hydro weapons, and each zone's loot reach the
  // browser.
  const data = sunkenCityData(getCatchRateData());
  const loot = zoneLoot(sunkenCityLoot.setups as unknown as SetupLoot[]);

  return (
    <>
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Sunken City calculator' }]}
      />
      <PageHeader {...pageIcons['/sunken-city-calculator']} title="Sunken City calculator" />
      <SunkenCityCalculator data={data} loot={loot} />
      <footer className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-(--muted)">
        <PageLink href="/guides/sunken-city">Sunken City guide</PageLink>
        <PageLink href="/locations/sunken-city">Mice and loot</PageLink>
      </footer>
    </>
  );
}
