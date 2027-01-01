import { notFound } from 'next/navigation';
import React from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { CollectionJsonLd } from '@/components/json-ld';
import { LocationCard } from '@/components/location-card';
import { MapPinIcon } from '@heroicons/react/20/solid';
import { PageHeader } from '@/components/page-header';
import styles from '@/components/field-guide/directory.module.css';
import { getLocation, getLocations } from '@/lib/site-data';
import { locationRank } from '@/lib/location-access';
import { firstSentence } from '@/lib/location-details';
import { locationImageUrl } from '@/lib/image-urls';
import { pageMetadata, notFoundMetadata } from '@/seo';
import { cleanDescription } from '@/utils';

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

  return (
    <>
      <CollectionJsonLd
        name={`${region.name} locations`}
        path={`/regions/${id}`}
        entries={region.locations.map((location) => ({
          name: location.name,
          path: `/locations/${location.id}`,
          image: locationImageUrl(location.id),
        }))}
      />
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Locations', href: '/locations' }, { name: region.name }]}
      />

      <PageHeader title={region.name} icon={MapPinIcon} />

      <ul className={styles.grid}>
        {region.locations.map(({ id, name }) => {
          const location = getLocation(id);
          return (
            <li key={id}>
              <LocationCard
                href={`/locations/${id}`}
                name={name}
                headingLevel={2}
                image={locationImageUrl(id)}
                rank={locationRank(id)}
                description={location?.description && firstSentence(cleanDescription(location.description))}
              />
            </li>
          );
        })}
      </ul>
    </>
  );
}
