import React, { Suspense } from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { ToolJsonLd } from '@/components/json-ld';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import { getBaitEconomy } from '@/lib/economy-data';

import { CheeseCostCalculator, CheeseCostFromUrl } from './calculator';
import { tool } from './metadata';
import { pageIcons } from '@/components/page-icons';

export { metadata } from './metadata';

export default function CheeseCostCalculatorPage() {
  // Built from the shop, recipe and potion files at build time; Markethunt's prices are added in the browser.
  const data = getBaitEconomy();
  return (
    <>
      <ToolJsonLd name={tool.title} description={tool.description} path={tool.path} />
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Cheese cost calculator' }]}
      />
      <PageHeader
        {...pageIcons['/cheese-cost-calculator']}
        title="Cheese cost calculator"
        description="For each ingredient, the cheaper of buying it and making it, through every shop, recipe, and potion."
      />
      {/* useSearchParams needs a Suspense boundary so the page can still be prerendered. */}
      <Suspense fallback={<CheeseCostCalculator data={data} />}>
        <CheeseCostFromUrl data={data} />
      </Suspense>
      <footer className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-(--muted)">
        <PageLink href="/profit-per-hunt">Profit per hunt</PageLink>
        <PageLink href="/reference/crafting">Crafting planner</PageLink>
        <PageLink href="https://markethunt.win">Markethunt</PageLink>
      </footer>
    </>
  );
}
