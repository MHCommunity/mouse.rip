import React from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { relicHunterIcon } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';

import { getEnvironments, getLocationForEnvironment, getRelicHunterHints } from '@/lib/site-data';
import { RelicHunterLive } from './relic-hunter-live';
import { RiddleFinder } from './riddle-finder';
import { ogCard, pageMetadata } from '@/seo';
import { SectionHeading } from '@/components/section-heading';

export const metadata = pageMetadata({
  title: 'Relic Hunter location and riddles',
  description: 'Check the latest Relic Hunter sighting in MouseHunt or look up her hiding place by riddle.',
  path: '/relic-hunter',
  image: ogCard({ title: 'Relic Hunter', icon: 'map-pin', accent: 'rose' }),
});

export default function RelicHunterPage() {
  const hints = getRelicHunterHints();
  const environments = getEnvironments();

  const nameById = new Map(environments.map((env) => [env.id, env.name ?? env.id]));
  const orderById = new Map(environments.map((env) => [env.id, env.order ?? 999]));

  const locationIds = Object.fromEntries(
    environments.flatMap(({ id }) => {
      const location = getLocationForEnvironment(id);
      return location ? [[id, location.id]] : [];
    }),
  );

  const entries = Object.entries(hints)
    .filter(([, list]) => list.length > 0)
    .sort(([a], [b]) => (orderById.get(a) ?? 999) - (orderById.get(b) ?? 999));

  return (
    <div>
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Relic Hunter' }]} />
      <PageHeader title="Relic Hunter" description="The Relic Hunter moves each day." {...relicHunterIcon} />

      <RelicHunterLive locationIds={locationIds} />

      <SectionHeading className="mt-12">Riddles by location</SectionHeading>
      <RiddleFinder
        locations={entries.map(([envId, list]) => {
          const locationId = locationIds[envId];
          return {
            envId,
            name: nameById.get(envId) ?? envId,
            locationId,
            href: locationId ? `/locations/${locationId}` : null,
            hints: list,
          };
        })}
      />
      <footer className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-(--muted)">
        <PageLink href="/guides/treasure-maps#ancient-relics-and-the-relic-hunter">Treasure maps guide</PageLink>
      </footer>
    </div>
  );
}
