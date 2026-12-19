import React, { Suspense } from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { ToolJsonLd } from '@/components/json-ld';
import { PageHeader } from '@/components/page-header';
import { pageIcons } from '@/components/page-icons';
import { PageLink } from '@/components/page-link';
import { ogCard, pageMetadata } from '@/seo';

import { CatchRateEstimator, CatchRateEstimatorFromUrl } from './estimator';

export const tool = {
  title: 'MouseHunt Catch Rate Estimator (CRE)',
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
      <PageHeader
        title="Catch rate estimator"
        description="Choose your gear or enter trap stats to see catch rates and minluck."
        {...pageIcons['/catch-rate-estimator']}
      />
      {/* The estimator reads a shared link with useSearchParams, which needs a Suspense boundary to prerender. */}
      <Suspense fallback={<CatchRateEstimator syncUrl={false} />}>
        <CatchRateEstimatorFromUrl />
      </Suspense>
      <p className="mt-8 text-sm text-(--muted)">
        Based on <PageLink href="https://tsitu.github.io/MH-Tools/cre.html">tsitu’s catch rate estimator</PageLink> with
        attraction rates from <PageLink href="https://www.mhct.win/">MHCT</PageLink>.
      </p>
    </div>
  );
}
