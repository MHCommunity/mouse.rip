import React, { Suspense } from 'react';

import { TrophyIcon } from '@heroicons/react/20/solid';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';

import { ToolJsonLd } from '@/components/json-ld';
import { ogCard, pageMetadata } from '@/seo';
import { BestSetup, BestSetupFromUrl } from './best-setup';

const tool = {
  title: 'MouseHunt Best Setup',
  description:
    'Rank every MouseHunt weapon, base, and charm for a location and cheese by catches, points, or gold, or find the best setup for one mouse.',
  path: '/best-setup',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({ title: 'Best setup', eyebrow: 'MouseHunt tool', icon: 'trophy', accent: 'amber' }),
});

export default function BestSetupPage() {
  return (
    <div>
      <ToolJsonLd name={tool.title} description={tool.description} path={tool.path} />
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Best setup' }]} />
      <PageHeader
        title="Best setup"
        description={
          <>
            Pick where you’re hunting to rank every weapon and base by how many mice they’d catch, or aim for one mouse,
            points, or gold. Built on{' '}
            <PageLink href="https://tsitu.github.io/MH-Tools/setup.html">tsitu’s Best Setup</PageLink>, with the same
            catch rates as the <PageLink href="/catch-rate-estimator">catch rate estimator</PageLink>.
          </>
        }
        icon={TrophyIcon}
        iconClassName="bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
      />
      {/* Best Setup reads a shared link with useSearchParams, which needs a Suspense boundary to prerender. */}
      <Suspense fallback={<BestSetup syncUrl={false} />}>
        <BestSetupFromUrl />
      </Suspense>
    </div>
  );
}
