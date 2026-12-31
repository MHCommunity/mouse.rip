import React, { Suspense } from 'react';

import { pageIcons } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import { Breadcrumbs } from '@/components/breadcrumbs';

import { getAllMice, getAllMiceGroups } from '@/lib/game-data';
import { EVENT_GROUP, eventsOf, subgroupsOf } from '@/lib/mice-filters';
import { mousePlaces, mouseRegions } from '@/lib/mice-filters-places';
import { pageMetadata } from '@/seo';
import { MiceBrowser, MiceBrowserFromUrl, type BrowserOptions } from './mice-browser';

export const metadata = pageMetadata({
  title: 'MouseHunt mice and groups',
  description:
    'Look up MouseHunt stats, minlucks, and attraction rates by mouse name, location, region, group, event, or power type.',
  path: '/mice',
});

export default function MiceIndexPage() {
  // The browser loads the full mouse list on demand.
  const mice = getAllMice();
  const options: BrowserOptions = {
    groups: getAllMiceGroups().map((group) => ({
      slug: group.id,
      name: group.name,
      count: group.mouse_ids.length,
      description: group.description_short || undefined,
      subgroups: subgroupsOf(mice, group.name),
    })),
    places: mousePlaces(),
    regions: mouseRegions(),
    events: eventsOf(mice.filter((mouse) => mouse.group === EVENT_GROUP)),
  };

  return (
    <div>
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Mice' }]} />
      <PageHeader
        title="Mice"
        description={
          <>
            Compare every mouse by points, gold, wisdom, and power in{' '}
            <PageLink href="/mice/rankings">Mouse rankings</PageLink>.
          </>
        }
        {...pageIcons['/mice']}
      />

      {/* The browser reads its filters off the URL with useSearchParams, which would opt this page into dynamic
          rendering without a boundary here. The page must stay static: game-data reads its JSON off disk at build
          time, and that disk isn't there in the Cloudflare worker. The fallback is the browser with no filters,
          so the search box and group cards are in the HTML and not waiting on JavaScript. */}
      <Suspense fallback={<MiceBrowser {...options} />}>
        <MiceBrowserFromUrl {...options} />
      </Suspense>
    </div>
  );
}
