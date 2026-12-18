import React from 'react';

import { toolArt } from '@/components/field-guide/tools';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageLink } from '@/components/page-link';
import { PageHeader } from '@/components/page-header';

import { getEnvironments, getLocations, getRelicHunterHints } from '@/lib/site-data';
import { RelicHunterLive } from './relic-hunter-live';
import { RiddleFinder } from './riddle-finder';
import { ogCard, pageMetadata } from '@/seo';
import { SectionHeading } from '@/components/section-heading';

export const metadata = pageMetadata({
  title: 'Relic Hunter Location & Hints',
  description: 'Check the latest Relic Hunter sighting in MouseHunt or look up her hiding place by riddle.',
  path: '/relic-hunter',
  image: ogCard({ title: 'Relic Hunter', icon: 'map-pin', accent: 'rose' }),
});

export default function RelicHunterPage() {
  const hints = getRelicHunterHints();
  const environments = getEnvironments();

  const nameById = new Map(environments.map((env) => [env.id, env.name ?? env.id]));
  const orderById = new Map(environments.map((env) => [env.id, env.order ?? 999]));

  // On-site location ids (hyphenated) so we can link hint locations to their pages.
  const locationIds = new Set<string>();
  for (const region of getLocations()) {
    for (const location of region.locations) {
      locationIds.add(location.id.toString());
    }
  }

  const entries = Object.entries(hints)
    .filter(([, list]) => list.length > 0)
    .sort(([a], [b]) => (orderById.get(a) ?? 999) - (orderById.get(b) ?? 999));

  return (
    <div>
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Relic Hunter' }]} />
      <PageHeader
        title="Relic Hunter"
        description="The Relic Hunter moves each day. This is her last reported location, with the riddles for each hiding place below."
        image={toolArt['relic-hunter']}
      />

      <RelicHunterLive locationIds={[...locationIds]} />

      <PageLink className="mt-4 inline-block" href="/relic-hunter-history">
        See past sightings by date and location
      </PageLink>

      <SectionHeading className="mt-12">Riddles by location</SectionHeading>
      <RiddleFinder
        locations={entries.map(([envId, list]) => {
          const locationId = envId.replace(/_/g, '-');
          return {
            envId,
            name: nameById.get(envId) ?? envId,
            href: locationIds.has(locationId) ? `/locations/${locationId}` : null,
            hints: list,
          };
        })}
      />
    </div>
  );
}
