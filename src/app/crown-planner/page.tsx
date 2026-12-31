import React from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';

import { CrownPlanner } from './planner';
import { pageIcons } from '@/components/page-icons';

export default function CrownPlannerPage() {
  return (
    <>
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Crown planner' }]}
      />
      <PageHeader
        {...pageIcons['/crown-planner']}
        title="Crown planner"
        description="Paste your catch counts and your trap to find the mice closest to a King’s Crown and the spots that catch the most mice you still need."
      />
      <CrownPlanner />
      <footer className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-(--muted)">
        <span>
          Crowns at 10, 100, 500, 1,000, and 2,500 catches, from MHWiki’s{' '}
          <PageLink href="https://mhwiki.hitgrab.com/wiki/index.php/King%27s_Crowns">King’s Crowns</PageLink> page
        </span>
        <span>
          Based on tsitu’s <PageLink href="https://tsitu.github.io/MH-Tools/crown.html">Crown Solver</PageLink>
        </span>
        <span>
          Rates use the same calculations as the <PageLink href="/catch-rate-estimator">catch rate estimator</PageLink>
        </span>
      </footer>
    </>
  );
}
