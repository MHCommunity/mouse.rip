import { getResourcesByCategory } from '@/lib/site-data';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { pageIcons } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';
import { ItemList } from '@/components/item-list';
import { pageMetadata } from '@/seo';

import React from 'react';

export const metadata = pageMetadata({
  title: 'MouseHunt Spreadsheets',
  description:
    'Community-maintained MouseHunt spreadsheets for minlucks, wisdom, crowns, item data, and location trap effects.',
  path: '/spreadsheets',
});

export default async function Spreadsheets() {
  const items = await getResourcesByCategory('spreadsheet');

  return (
    <>
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Spreadsheets' }]} />
      <PageHeader
        title="MouseHunt spreadsheets"
        description="Community-maintained sheets for minlucks, wisdom, crowns, and item data."
        count={items.length}
        countLabel="spreadsheets"
        {...pageIcons['/spreadsheets']}
      />
      <ItemList items={items} showCategory={false} />
    </>
  );
}
