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
import { locationImageUrl } from '@/lib/image-urls';
import { pageMetadata } from '@/seo';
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
  if (!region) return { title: 'Not Found' };

  const names = region.locations.map((location) => location.name);
  return pageMetadata({
    title: `${region.name} Locations in MouseHunt`,
    description: `Find mice, cheese, and loot in ${region.name}. ${names.length > 3 ? 'Locations include ' : 'Visit '}${new Intl.ListFormat('en').format(names.slice(0, 3))}.`,
    path: `/regions/${id}`,
  });
}

/** Trims a game description to its first sentence, for a card. */
function firstSentence(text: string): string {
  const match = text.match(/^.+?[.!?](\s|$)/);
  return (match ? match[0] : text).trim();
}

export default async function RegionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const region = getRegion(id);
  if (!region) notFound();

  // Many mice live in several locations, so the region total counts each species once.
  const regionMouseIds = new Set<number>();
  const locations = region.locations.map((entry) => {
    const location = getLocation(entry.id);
    const description = location?.description ? firstSentence(cleanDescription(location.description)) : undefined;
    const mice = getMiceForRegionName(entry.name);
    for (const mouse of mice) regionMouseIds.add(mouse.id);
    return { id: entry.id, name: entry.name, description, mice: mice.length };
  });
  const totalMice = regionMouseIds.size;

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
        count={totalMice}
        countLabel={`${totalMice === 1 ? 'mouse' : 'mice'} across ${formatCount(locations.length, 'location')}`}
        icon={MapPinIcon}
        iconColor="sky"
      />

      <ul className={styles.grid}>
        {locations.map((location) => (
          <li key={location.id}>
            <ToolCard
              href={`/locations/${location.id}`}
              title={location.name}
              headingLevel={2}
              image={locationImageUrl(location.id)}
              description={[location.mice > 0 && formatCount(location.mice, 'mouse', 'mice'), location.description]
                .filter(Boolean)
                .join('. ')}
            />
          </li>
        ))}
      </ul>
    </>
  );
}
