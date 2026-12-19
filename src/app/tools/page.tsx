import { pageIcons } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';
import React from 'react';
import { CollectionJsonLd } from '@/components/json-ld';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { pageMetadata } from '@/seo';
import { getToolDirectory } from './directory-data';
import { ToolDirectory } from './tool-directory';

export const metadata = pageMetadata({
  title: 'MouseHunt Tools',
  description:
    'Find MouseHunt calculators, map planners, loot and convertible lookups, event timers, and regional tools.',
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
      <PageHeader title="MouseHunt tools" count={items.length} countLabel="tools" {...pageIcons['/tools']} />
      <ToolDirectory items={items} groups={groups} />
    </>
  );
}
