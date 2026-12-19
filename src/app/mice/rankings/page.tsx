import React, { Suspense } from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { pageIcons } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';

import { getAllMice, getAllMiceGroups, mouseSlug } from '@/lib/game-data';
import { mouseGroupImageUrl } from '@/lib/image-urls';
import { pageMetadata } from '@/seo';
import { packMice, type RankedMouse } from '@/lib/rankings';

import { RankingsTable, RankingsTableFromUrl } from './rankings-table';

export const metadata = pageMetadata({
  title: 'MouseHunt Mice Ranked by Points, Gold & Wisdom',
  description: 'Every MouseHunt mouse ranked by the points, gold, and wisdom it gives when caught.',
  path: '/mice/rankings',
});

export default function MouseRankingsPage() {
  const groupImages = Object.fromEntries(getAllMiceGroups().map(({ name, id }) => [name, mouseGroupImageUrl(id)]));
  const all: RankedMouse[] = getAllMice().map((mouse) => ({
    slug: mouseSlug(mouse.type),
    name: mouse.name,
    group: mouse.group,
    subgroup: mouse.subgroup ?? '',
    points: mouse.points,
    gold: mouse.gold,
    wisdom: mouse.wisdom,
  }));
  const mice = packMice(all);

  return (
    <div>
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Mice', href: '/mice' }, { name: 'Mouse rankings' }]} />
      <PageHeader
        title="Mouse rankings"
        {...pageIcons['/mice/rankings']}
        description="Mice with the same reward share a rank. Filters keep each mouse’s overall rank."
        count={all.length}
        countLabel="mice"
      />
      {/* The table reads ?by= and ?group= with useSearchParams, which needs a Suspense boundary to prerender. */}
      <Suspense
        fallback={
          <RankingsTable mice={mice} groupImages={groupImages} initialBy="points" initialGroup="" syncUrl={false} />
        }
      >
        <RankingsTableFromUrl mice={mice} groupImages={groupImages} />
      </Suspense>
    </div>
  );
}
