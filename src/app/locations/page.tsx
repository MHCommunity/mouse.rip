import { pageIcons } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';
import React, { Suspense } from 'react';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { CollectionJsonLd } from '@/components/json-ld';
import { getLocationLoot, getMiceForRegionName } from '@/lib/game-data';
import { getLocations } from '@/lib/site-data';
import { locationRank } from '@/lib/location-access';
import { locationImageUrl } from '@/lib/image-urls';
import { EVENT_AREAS, eventAreaImageUrl } from '@/lib/event-locations';
import { eventAreaMice } from '@/lib/events';
import { ogCard, pageMetadata } from '@/seo';
import { LocationDirectory, LocationDirectoryFromUrl } from './location-directory';

const description =
  'Find MouseHunt locations by region, mouse, or loot. Check which cheese to use and compare minlucks.';
export const metadata = pageMetadata({
  title: 'MouseHunt locations by region',
  path: '/locations',
  description,
  image: ogCard({ title: 'Locations by region', icon: 'map-pin', accent: 'green' }),
});

export default function Locations() {
  const regions = [
    ...getLocations().map(({ id, name, locations }) => ({
      id,
      name,
      locations: locations.map((area) => ({
        id: area.id,
        name: area.name,
        rank: locationRank(area.id),
        mice: getMiceForRegionName(area.name).map((mouse) => mouse.name),
        drops: [...new Set(getLocationLoot(area.name).map((item) => item.name))],
      })),
    })),
    // Event areas open only while their event runs, so they come last, under their events.
    {
      id: 'events',
      name: 'Event areas',
      href: '/events',
      locations: EVENT_AREAS.map((area) => ({
        id: area.id,
        name: area.name,
        rank: { id: area.title, name: area.titleName },
        image: eventAreaImageUrl(area.environmentId),
        mice: eventAreaMice(area).groups.flatMap((group) => group.mice.map(({ mouse }) => mouse.name)),
        drops: [...new Set(getLocationLoot(area.name).map((item) => item.name))],
      })),
    },
  ];
  return (
    <>
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Locations' }]} />
      <CollectionJsonLd
        name="MouseHunt locations"
        path="/locations"
        description={description}
        entries={regions.flatMap((region) =>
          region.locations.map((area) => ({
            name: area.name,
            path: '/locations/' + area.id,
            image: 'image' in area ? area.image : locationImageUrl(area.id),
          })),
        )}
      />
      <PageHeader title="Locations" {...pageIcons['/locations']} />
      {/* Reading the address needs a Suspense boundary to keep this page static. The fallback is the full list. */}
      <Suspense fallback={<LocationDirectory regions={regions} />}>
        <LocationDirectoryFromUrl regions={regions} />
      </Suspense>
    </>
  );
}
