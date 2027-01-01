import { ChartBarIcon } from '@heroicons/react/20/solid';
import React from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { unindexedPageMetadata } from '@/seo';
import { SnowballData } from './snowball-data';

const title = 'Snowball Showdown data';
const path = '/snowball-solver/data';

export const metadata = unindexedPageMetadata({
  title,
  path,
  description: 'Explore Snowball Showdown heatmaps, compare solvers, and replay boards recorded by MouseHunt Improved.',
});

export default function SnowballDataPage() {
  return (
    <>
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: title }]} />
      <PageHeader icon={ChartBarIcon} title={title} />
      <SnowballData />
    </>
  );
}
