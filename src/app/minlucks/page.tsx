import React, { Suspense } from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import type { FilterGroup } from '@/components/mouse-filter-fields';
import { luckIcon } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import { getAllMice, getAllMiceGroups } from '@/lib/game-data';
import { mouseGroupImageUrl } from '@/lib/image-urls';
import { subgroupsOf } from '@/lib/mice-filters';
import { mousePlaces, mouseRegions } from '@/lib/mice-filters-places';

import { MinLucks, MinLucksFromUrl, type MinluckOptions } from './minlucks';

export default function MinLucksPage() {
  const mice = getAllMice();
  const groups: FilterGroup[] = getAllMiceGroups()
    .map((group) => ({
      name: group.name,
      image: mouseGroupImageUrl(group.id),
      subgroups: subgroupsOf(mice, group.name),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const options: MinluckOptions = { places: mousePlaces(), regions: mouseRegions(), groups };

  // MinLucks reads its filters with useSearchParams, which needs a Suspense boundary so the header can still be
  // prerendered.
  return (
    <div>
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Minlucks' }]} />
      <PageHeader
        title="Minlucks"
        description={
          <>
            Minluck is the least luck you need to guarantee a catch if you attract the mouse. It varies by power type.{' '}
            <PageLink href="/reference/mechanics">How power and luck add up</PageLink>
          </>
        }
        {...luckIcon}
      />
      {/* Until the link's filters are readable, show the page unfiltered rather than nothing. */}
      <Suspense fallback={<MinLucks {...options} syncUrl={false} />}>
        <MinLucksFromUrl {...options} />
      </Suspense>
    </div>
  );
}
