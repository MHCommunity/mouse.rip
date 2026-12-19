import { pageIcons } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';
import React, { Suspense } from 'react';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { CollectionJsonLd } from '@/components/json-ld';
import { getLocationLoot, getMiceForRegionName } from '@/lib/game-data';
import { getLocations } from '@/lib/site-data';
import { locationImageUrl } from '@/lib/image-urls';
import { pageMetadata } from '@/seo';
import { LocationDirectory, LocationDirectoryFromUrl } from './location-directory';

const description =
  'Find MouseHunt locations by region, mouse, or loot. Check which cheese to use, compare minlucks, and plan a hunt.';
export const metadata = pageMetadata({ title: 'MouseHunt Locations by Region', path: '/locations', description });

export default function Locations() {
  const regions = getLocations().map(({ id, name, locations }) => ({
    id,
    name,
    locations: locations.map((area) => ({
      id: area.id,
      name: area.name,
      mice: getMiceForRegionName(area.name).map((mouse) => mouse.name),
      drops: [...new Set(getLocationLoot(area.name).map((item) => item.name))],
    })),
  }));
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
            image: locationImageUrl(area.id),
          })),
        )}
      />
      <PageHeader
        title="Locations"
        count={regions.reduce((sum, region) => sum + region.locations.length, 0)}
        countLabel="locations"
        {...pageIcons['/locations']}
      />
      {/* Reading the address needs a Suspense boundary to keep this page static. The fallback is the full list. */}
      <Suspense fallback={<LocationDirectory regions={regions} />}>
        <LocationDirectoryFromUrl regions={regions} />
      </Suspense>
    </>
  );
}
