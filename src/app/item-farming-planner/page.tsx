import React, { Suspense } from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import { farmableItems } from '@/lib/item-farming';

import { ItemFarmingPlanner, ItemFarmingPlannerFromUrl } from './planner';
import { pageIcons } from '@/components/page-icons';

export default function ItemFarmingPlannerPage() {
  // Read at build time. Only the item list reaches the page; each item's drops load when it's picked.
  const items = farmableItems().map(({ type, name }) => ({ type, name }));
  return (
    <div>
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Item farming planner' }]}
      />
      <PageHeader title="Item farming planner" {...pageIcons['/item-farming-planner']} />
      {/* The planner reads a shared link with useSearchParams, which needs a Suspense boundary to prerender. */}
      <Suspense fallback={<ItemFarmingPlanner items={[]} syncUrl={false} />}>
        <ItemFarmingPlannerFromUrl items={items} />
      </Suspense>
      <p className="mt-8 text-sm text-(--muted)">
        Drop and attraction rates from <PageLink href="https://www.mhct.win/">MHCT</PageLink> and{' '}
        <PageLink href="https://github.com/tsitu/MH-Tools">MH-Tools</PageLink>. Catch rates use the same calculations as
        the <PageLink href="/catch-rate-estimator">catch rate estimator</PageLink>.
      </p>
    </div>
  );
}
