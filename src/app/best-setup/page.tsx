import React, { Suspense } from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { pageIcons } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';

import { ToolJsonLd } from '@/components/json-ld';
import { ogCard, pageMetadata } from '@/seo';
import { BestSetup, BestSetupFromUrl } from './best-setup';

const tool = {
  title: 'MouseHunt Best Setup Calculator',
  description:
    'Find the best MouseHunt weapon, base, and charm for a location or mouse. Compare catch rates, gold, and points with your own gear, auras, and codexes.',
  path: '/best-setup',
};

export const metadata = pageMetadata({
  ...tool,
  image: ogCard({ title: 'Best setup', icon: 'trophy', accent: 'amber' }),
});

export default function BestSetupPage() {
  return (
    <div>
      <ToolJsonLd name={tool.title} description={tool.description} path={tool.path} />
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Best setup' }]} />
      <PageHeader
        title="Best setup"
        description="Compare all traps or paste your gear list to rank the setups you own."
        {...pageIcons['/best-setup']}
      />
      {/* Best Setup reads a shared link with useSearchParams, which needs a Suspense boundary to prerender. */}
      <Suspense fallback={<BestSetup syncUrl={false} />}>
        <BestSetupFromUrl />
      </Suspense>
      <footer className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-(--muted)">
        <PageLink href="/upgrade-planner">Upgrade planner</PageLink>
        <PageLink href="/crown-planner">Crown planner</PageLink>
        <span>
          Based on <PageLink href="https://tsitu.github.io/MH-Tools/setup.html">tsitu’s Best Setup</PageLink>. Rates use
          the same calculations as the <PageLink href="/catch-rate-estimator">catch rate estimator</PageLink>.
        </span>
      </footer>
    </div>
  );
}
