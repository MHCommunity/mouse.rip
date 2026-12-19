import { getResourcesByCategory } from '@/lib/site-data';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { pageIcons } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import { ItemList } from '@/components/item-list';
import { pageMetadata } from '@/seo';

import React from 'react';
import { UserscriptTagBar } from '@/components/userscript-tag-bar';

export const metadata = pageMetadata({
  title: 'MouseHunt Userscripts',
  description: 'Add Marketplace price charts, event puzzle helpers, and map tools to MouseHunt with userscripts.',
  path: '/userscripts',
});

export default async function Userscripts() {
  const items = getResourcesByCategory('userscript');

  return (
    <>
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Userscripts' }]} />
      <PageHeader
        title="MouseHunt userscripts"
        description={
          <>
            You can install these scripts individually or get most of their features in the{' '}
            <PageLink href="/extensions">MouseHunt Improved</PageLink> browser extension.
          </>
        }
        count={items.length}
        countLabel="userscripts"
        {...pageIcons['/userscripts']}
      />
      <UserscriptTagBar scripts={items} />
      <ItemList items={items} showCategory={false} showtags />
    </>
  );
}
