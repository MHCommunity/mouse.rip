import React from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import { getCatchRateData } from '@/lib/game-data';

import { FieryWarpathCalculator } from './calculator';
import { fieryWarpathData } from './data';
import { pageIcons } from '@/components/page-icons';

export default function FieryWarpathCalculatorPage() {
  // Read at build time; only the Fiery Warpath's populations and the gear to pick reach the browser.
  const data = fieryWarpathData(getCatchRateData());

  return (
    <>
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Fiery Warpath calculator' }]}
      />
      <PageHeader {...pageIcons['/fiery-warpath-calculator']} title="Fiery Warpath calculator" />
      <FieryWarpathCalculator data={data} />
      <footer className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-(--muted)">
        <PageLink href="/locations/fiery-warpath">Mice and loot</PageLink>
      </footer>
    </>
  );
}
