import React, { Suspense } from 'react';

import { itemImageUrl } from '@/lib/image-urls';
import { PageHeader } from '@/components/page-header';
import { Breadcrumbs } from '@/components/breadcrumbs';

import { getAllGameItems } from '@/lib/game-data';
import { orderClassifications } from '@/lib/item-classifications';
import { pageMetadata } from '@/seo';
import { ItemsBrowser, ItemsBrowserFromUrl } from './items-browser';

export const metadata = pageMetadata({
  title: 'MouseHunt Items',
  description:
    'Find MouseHunt items by name or type. Check trap stats, see which mice drop an item, or look inside a chest.',
  path: '/items',
});

export default function ItemsIndexPage() {
  const items = getAllGameItems();

  // Only the per-type totals cross to the client. The item list itself is a
  // code-split chunk the browser fetches on demand (see @/lib/client-index) —
  // inlining all 4,033 items here would put ~70 KB of duplicated JSON into this
  // page's HTML, and again into search's.
  const counts: Record<string, number> = {};
  for (const item of items) {
    const key = item.classification || 'other';
    counts[key] = (counts[key] ?? 0) + 1;
  }

  const classificationOrder = orderClassifications(Object.keys(counts));

  return (
    <div>
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Items' }]} />
      <PageHeader
        title="Items"
        count={items.length}
        countLabel="items"
        image={itemImageUrl('cheddar_cheese', 'large')}
      />

      {/* The browser reads its filters off the URL with useSearchParams, which would opt this page into dynamic
          rendering without a boundary here. The page must stay static: game-data reads its JSON off disk at build
          time, and that disk isn't there in the Cloudflare worker. The fallback is the browser with no filters,
          so the search box and type cards are in the HTML and not waiting on JavaScript. */}
      <Suspense fallback={<ItemsBrowser counts={counts} classificationOrder={classificationOrder} />}>
        <ItemsBrowserFromUrl counts={counts} classificationOrder={classificationOrder} />
      </Suspense>
    </div>
  );
}
