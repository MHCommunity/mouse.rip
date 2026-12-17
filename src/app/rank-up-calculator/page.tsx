import React, { Suspense } from 'react';

import { toolArt } from '@/components/field-guide/tools';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';

import { titleImageUrl } from '@/lib/image-urls';
import { getTitles } from '@/lib/site-data';
import { WISDOM_BY_TITLE } from '@/lib/titles';
import { ToolJsonLd } from '@/components/json-ld';
import { ogCard, pageMetadata } from '@/seo';
import { RankUpCalculator, RankUpCalculatorFromUrl, type RankTitle } from './rank-up-calculator';

const tool = {
  title: 'MouseHunt Rank-Up Calculator',
  description: 'Choose a MouseHunt title to see how much wisdom you need and how many hunts or catches it could take.',
  path: '/rank-up-calculator',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({ title: 'Rank-up calculator', icon: 'trending-up', accent: 'amber' }),
});

export default function RankUpCalculatorPage() {
  const titles: RankTitle[] = getTitles()
    .filter((title) => WISDOM_BY_TITLE[title.id] !== undefined)
    .sort((a, b) => a.order - b.order)
    .map((title) => ({
      id: title.id,
      name: title.name,
      wisdom: WISDOM_BY_TITLE[title.id],
      image: titleImageUrl(title.id),
    }));

  return (
    <>
      <ToolJsonLd name={tool.title} description={tool.description} path={tool.path} />
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Rank-up calculator' }]}
      />
      <PageHeader
        title="Rank-up calculator"
        description={
          <>
            Use your title and progress, or check the{' '}
            <PageLink href="https://www.mousehuntgame.com/item.php?item_type=wisdom_stat_item">Wisdom</PageLink> item in
            your inventory for the exact amount.
          </>
        }
        image={toolArt['rank-up-calculator']}
      />
      {/* The calculator reads a shared link's entries with useSearchParams, which needs a Suspense boundary to prerender. */}
      <Suspense fallback={<RankUpCalculator titles={titles} syncUrl={false} />}>
        <RankUpCalculatorFromUrl titles={titles} />
      </Suspense>
    </>
  );
}
