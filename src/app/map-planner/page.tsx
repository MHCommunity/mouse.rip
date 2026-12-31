import React, { Suspense } from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { pageIcons } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';

import planner from '@/data/generated/map-planner.json';
import { buildCatalog } from '@/lib/catch-rate/data';
import { baseForStage, pickerStage } from '@/lib/catch-rate/stages';
import { getCatchRateData } from '@/lib/game-data';
import { plannerPlaces } from '@/lib/map-plan';
import { getLocations } from '@/lib/site-data';
import { plannerMapGroups } from '@/lib/upstream-data';
import { ToolJsonLd } from '@/components/json-ld';
import { ogCard, pageMetadata } from '@/seo';
import { MapPlanner, MapPlannerFromUrl, type EstimatorIds } from './map-planner';

const tool = {
  title: 'MouseHunt treasure map planner',
  description:
    'Compare MHCT attraction rates by location, cheese, and charm for the mice on your MouseHunt treasure map.',
  path: '/map-planner',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({ title: 'Map planner', icon: 'map', accent: 'sky' }),
});

/**
 * The catch rate estimator's ids for the names in the planner's data, so each setup can link to the estimator with
 * its location, stage, cheese, and charm picked. Only the names the planner uses, to keep the page small.
 */
function estimatorIds(): EstimatorIds {
  const catalog = buildCatalog(getCatchRateData());
  const known = (names: string[], ids: Map<string, string>) =>
    Object.fromEntries(names.flatMap((name) => (ids.has(name) ? [[name, ids.get(name)!]] : [])));
  const locations = known(planner.locations, new Map(catalog.locations.map(({ id, name }) => [name, id])));
  const stages: EstimatorIds['stages'] = {};
  // An Iceberg sample such as "Bombing Run (Magnet)" is the picker's stage with one base armed.
  for (const stage of planner.stages.filter((stage) => stage && pickerStage(stage) !== stage)) {
    for (const [name, id] of Object.entries(locations)) {
      const base = baseForStage(catalog, id, stage);
      if (base) stages[name + '|' + stage] = { stage: pickerStage(stage), base };
    }
  }
  return {
    locations,
    stages,
    cheeses: known(planner.cheeses, new Map([...catalog.cheeseName].map(([type, name]) => [name, type]))),
    charms: known(planner.charms, new Map([...catalog.charms.values()].map(({ type, name }) => [name, type]))),
  };
}

export default function MapPlannerPage() {
  const places = plannerPlaces(planner.locations, getLocations());
  const estimator = estimatorIds();
  const mapGroups = plannerMapGroups();

  return (
    <div>
      <ToolJsonLd name={tool.title} description={tool.description} path={tool.path} />
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Map planner' }]} />
      <PageHeader
        title="Map planner"
        description={
          <>
            Paste the names left on your map to see which mice you can hunt together. Attraction rates come from{' '}
            <PageLink href="https://www.mhct.win/">MHCT</PageLink>.
          </>
        }
        {...pageIcons['/map-planner']}
      />
      {/* The planner reads ?mice= with useSearchParams, which needs a Suspense boundary to prerender. */}
      <Suspense fallback={<MapPlanner places={places} estimator={estimator} mapGroups={mapGroups} syncUrl={false} />}>
        <MapPlannerFromUrl places={places} estimator={estimator} mapGroups={mapGroups} />
      </Suspense>
      <footer className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-(--muted)">
        <PageLink href="/guides/treasure-maps">Treasure maps guide</PageLink>
        <PageLink href="/guides/treasure-map-mega-party">Treasure Map Mega Party guide</PageLink>
      </footer>
    </div>
  );
}
