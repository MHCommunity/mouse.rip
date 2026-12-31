import React, { Suspense } from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { ToolJsonLd } from '@/components/json-ld';
import { PageHeader } from '@/components/page-header';
import { pageIcons } from '@/components/page-icons';
import { PageLink } from '@/components/page-link';
import { ogCard, pageMetadata } from '@/seo';

import { CatchRateEstimator, CatchRateEstimatorFromUrl } from './estimator';

export const tool = {
  title: 'MouseHunt catch rate estimator (CRE)',
  description:
    'Calculate MouseHunt catch rates, attraction, and minluck by location, stage, and cheese. Choose your gear or enter trap stats, compare setups, and share the results.',
  path: '/catch-rate-estimator',
};

export const defaults = pageMetadata({
  ...tool,
  image: ogCard({ title: 'Catch rate estimator', icon: 'scale', accent: 'pink' }),
});

/** The estimator page, for both its own address and the share path. */
export function EstimatorPage() {
  return (
    <div>
      <ToolJsonLd name={tool.title} description={tool.description} path={tool.path} />
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Catch rate estimator' }]}
      />
      <PageHeader title="Catch rate estimator" {...pageIcons['/catch-rate-estimator']} />
      {/* The estimator reads a shared link with useSearchParams, which needs a Suspense boundary to prerender. */}
      <Suspense fallback={<CatchRateEstimator syncUrl={false} />}>
        <CatchRateEstimatorFromUrl />
      </Suspense>
      <footer className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-(--muted)">
        <PageLink href="/reference/mechanics">How power and luck add up</PageLink>
        <PageLink href="/upgrade-planner">Upgrade planner</PageLink>
        <PageLink href="/crown-planner">Crown planner</PageLink>
        <span>
          Based on <PageLink href="https://tsitu.github.io/MH-Tools/cre.html">tsitu’s catch rate estimator</PageLink>{' '}
          with attraction rates from <PageLink href="https://www.mhct.win/">MHCT</PageLink>.
        </span>
      </footer>
    </div>
  );
}
