import React, { Suspense } from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import { getUpgradeCatalog } from '@/lib/upgrade-catalog-data';

import { UpgradePlanner, UpgradePlannerFromUrl } from './planner';
import { pageIcons } from '@/components/page-icons';

export default function UpgradePlannerPage() {
  // Read at build time: the shops, recipes, and ranks the planner needs reach the browser, and catch rates load there.
  const data = getUpgradeCatalog();
  return (
    <>
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Upgrade planner' }]}
      />
      <PageHeader
        {...pageIcons['/upgrade-planner']}
        title="Upgrade planner"
        description="Enter your rank, your gold, and the gear you own to see the next weapon and base worth buying."
      />
      {/* The planner reads a shared link with useSearchParams, which needs a Suspense boundary to prerender. */}
      <Suspense fallback={<UpgradePlanner data={data} ready={false} />}>
        <UpgradePlannerFromUrl data={data} />
      </Suspense>
      <footer className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-(--muted)">
        <PageLink href="/guides/trap-progression">Trap progression guide</PageLink>
        <PageLink href="/best-setup">Best setup</PageLink>
        <PageLink href="/titles">Ranks and what they unlock</PageLink>
        <span>
          Prices and shops come from the game. Catch rates use the{' '}
          <PageLink href="/catch-rate-estimator">catch rate estimator</PageLink>.
        </span>
      </footer>
    </>
  );
}
