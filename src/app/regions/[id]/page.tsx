import { notFound } from 'next/navigation';
import React from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { CollectionJsonLd } from '@/components/json-ld';
import { MapPinIcon } from '@heroicons/react/20/solid';
import { PageHeader } from '@/components/page-header';
import { ToolCard } from '@/components/tool-card';
import styles from '@/components/field-guide/directory.module.css';
import { getLocation, getLocations } from '@/lib/site-data';
import { getMiceForRegionName } from '@/lib/game-data';
import { locationRank } from '@/lib/location-access';
import { firstSentence } from '@/lib/location-details';
import { locationImageUrl } from '@/lib/image-urls';
import { pageMetadata, notFoundMetadata } from '@/seo';
import { cleanDescription, formatCount } from '@/utils';

export const dynamicParams = false;

export function generateStaticParams() {
  return getLocations().map((region) => ({ id: region.id }));
}

function getRegion(id: string) {
  return getLocations().find((region) => region.id === id);
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const region = getRegion(id);
  if (!region) return notFoundMetadata();

  const names = region.locations.map((location) => location.name);
  return pageMetadata({
    title: `${region.name} locations in MouseHunt`,
    description: `Find mice, cheese, and loot in ${region.name}. ${names.length > 3 ? 'Locations include ' : 'Visit '}${new Intl.ListFormat('en').format(names.slice(0, 3))}.`,
    path: `/regions/${id}`,
  });
}

export default async function RegionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const region = getRegion(id);
  if (!region) notFound();

  // A mouse found in more than one of the region's locations counts once in the total.
  const regionMice = new Set<number>();
  const locations = region.locations.map((entry) => {
    const location = getLocation(entry.id);
    const description = location?.description ? firstSentence(cleanDescription(location.description)) : undefined;
    const mice = getMiceForRegionName(entry.name);
    for (const mouse of mice) regionMice.add(mouse.id);
    return { id: entry.id, name: entry.name, description, mice: mice.length, rank: locationRank(entry.id)?.name };
  });

  return (
    <>
      <CollectionJsonLd
        name={`${region.name} locations`}
        path={`/regions/${id}`}
        entries={locations.map((location) => ({
          name: location.name,
          path: `/locations/${location.id}`,
          image: locationImageUrl(location.id),
        }))}
      />
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Locations', href: '/locations' }, { name: region.name }]}
      />

      <PageHeader
        title={region.name}
        icon={MapPinIcon}
        description={
          regionMice.size > 0
            ? `${formatCount(regionMice.size, 'mouse', 'mice')} in ${formatCount(locations.length, 'location')}.`
            : undefined
        }
      />

      <ul className={styles.grid}>
        {locations.map((location) => (
          <li key={location.id}>
            <ToolCard
              href={`/locations/${location.id}`}
              title={location.name}
              headingLevel={2}
              image={locationImageUrl(location.id)}
              description={[
                location.rank && `${location.rank} rank`,
                location.mice > 0 && formatCount(location.mice, 'mouse', 'mice'),
                location.description,
              ]
                .filter(Boolean)
                .join('. ')}
            />
          </li>
        ))}
      </ul>
    </>
  );
}
