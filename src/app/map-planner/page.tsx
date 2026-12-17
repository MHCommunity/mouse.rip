import React, { Suspense } from 'react';

import { toolArt } from '@/components/field-guide/tools';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';

import planner from '@/data/generated/map-planner.json';
import { plannerPlaces } from '@/lib/map-plan';
import { getLocations } from '@/lib/site-data';
import { ToolJsonLd } from '@/components/json-ld';
import { ogCard, pageMetadata } from '@/seo';
import { MapPlanner, MapPlannerFromUrl } from './map-planner';

const tool = {
  title: 'MouseHunt Treasure Map Planner',
  description:
    'Compare MHCT attraction rates by location, cheese and charm for the mice on your MouseHunt treasure map.',
  path: '/map-planner',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({ title: 'Treasure map planner', icon: 'map', accent: 'sky' }),
});

export default function MapPlannerPage() {
  const places = plannerPlaces(planner.locations, getLocations());

  return (
    <div>
      <ToolJsonLd name={tool.title} description={tool.description} path={tool.path} />
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Treasure map planner' }]}
      />
      <PageHeader
        title="Treasure map planner"
        description={
          <>
            Paste the names left on your map to see which mice you can hunt together. Attraction rates come from{' '}
            <PageLink href="https://www.mhct.win/">MHCT</PageLink>.
          </>
        }
        image={toolArt['map-planner']}
      />
      {/* The planner reads ?mice= with useSearchParams, which needs a Suspense boundary to prerender. */}
      <Suspense fallback={<MapPlanner places={places} initialIds={[]} syncUrl={false} />}>
        <MapPlannerFromUrl places={places} />
      </Suspense>
    </div>
  );
}
