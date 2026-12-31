import { pageIcons } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';
import React, { Suspense } from 'react';
import { CollectionJsonLd } from '@/components/json-ld';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { pageMetadata } from '@/seo';
import { getToolDirectory } from './directory-data';
import { ToolDirectory, ToolDirectoryFromUrl } from './tool-directory';

export const metadata = pageMetadata({
  title: 'MouseHunt tools',
  description:
    'Find MouseHunt calculators, map planners, loot and convertible lookups, location timers, and regional tools.',
  path: '/tools',
});

export default function Tools() {
  const { items, groups } = getToolDirectory();
  return (
    <>
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Tools' }]} />
      <CollectionJsonLd
        name="MouseHunt tools"
        path="/tools"
        entries={items.filter((item) => !item.external).map((item) => ({ name: item.name, path: item.url }))}
      />
      <PageHeader title="MouseHunt tools" {...pageIcons['/tools']} />
      <Suspense fallback={<ToolDirectory items={items} groups={groups} />}>
        <ToolDirectoryFromUrl items={items} groups={groups} />
      </Suspense>
    </>
  );
}
