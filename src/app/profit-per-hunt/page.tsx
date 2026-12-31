import React, { Suspense } from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { ToolJsonLd } from '@/components/json-ld';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';

import { tool } from './metadata';
import { ProfitPerHunt, ProfitPerHuntFromUrl } from './ranker';
import { pageIcons } from '@/components/page-icons';

export { metadata } from './metadata';

export default function ProfitPerHuntPage() {
  return (
    <>
      <ToolJsonLd name={tool.title} description={tool.description} path={tool.path} />
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Profit per hunt' }]}
      />
      <PageHeader
        {...pageIcons['/profit-per-hunt']}
        title="Profit per hunt"
        description="Mouse gold and loot at Markethunt prices, minus the cheese you use, for every place with attraction data."
      />
      {/* The ranking reads a shared link with useSearchParams, which needs a Suspense boundary to prerender. */}
      <Suspense fallback={<ProfitPerHunt />}>
        <ProfitPerHuntFromUrl />
      </Suspense>
      <footer className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-(--muted)">
        <PageLink href="/cheese-cost-calculator">Cheese cost calculator</PageLink>
        <PageLink href="/catch-rate-estimator">Catch rate estimator</PageLink>
        <PageLink href="/best-setup">Best setup</PageLink>
      </footer>
    </>
  );
}
