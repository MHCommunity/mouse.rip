import React, { Suspense } from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { ToolJsonLd } from '@/components/json-ld';
import { floorsIcon } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import { getCatchRateData } from '@/lib/game-data';

import { floorsData } from './data';
import { ValourRiftFloors, ValourRiftFloorsFromUrl } from './floors';
import { tool } from './metadata';

export { metadata } from './metadata';

export default function ValourRiftFloorsPage() {
  // Read at build time; only the tower's mice and attraction rates reach the browser.
  const data = floorsData(getCatchRateData());
  return (
    <>
      <ToolJsonLd name={tool.title} description={tool.description} path={tool.path} />
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Valour Rift floors' }]}
      />
      <PageHeader title="Valour Rift floors" description="Floor types repeat every eight floors." {...floorsIcon} />
      {/* useSearchParams needs a Suspense boundary so the header can still be prerendered. */}
      {/* Until the link's floor is readable, show the full cycle rather than nothing. */}
      <Suspense fallback={<ValourRiftFloors data={data} initialFloor="" syncUrl={false} />}>
        <ValourRiftFloorsFromUrl data={data} />
      </Suspense>
      <footer className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-(--muted)">
        <PageLink href="/valour-rift-simulator">Run simulator</PageLink>
        <PageLink href="/guides/valour-rift">Valour Rift guide</PageLink>
        <PageLink href="/guides/valour-rift-upgrades-and-simulators">Upgrades and simulators</PageLink>
        <PageLink href="/guides/valour-rift-prestige-push">Prestige push</PageLink>
        <PageLink href="/locations/valour-rift">Mice and loot</PageLink>
      </footer>
    </>
  );
}
