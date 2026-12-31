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
      <PageHeader {...pageIcons['/crown-planner']} title="Crown planner" />
      <CrownPlanner />
      <footer className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-(--muted)">
        <span>
          <PageLink href="https://mhwiki.hitgrab.com/wiki/index.php/King%27s_Crowns">King’s Crowns on MHWiki</PageLink>
        </span>
        <span>
          Based on tsitu’s <PageLink href="https://tsitu.github.io/MH-Tools/crown.html">Crown Solver</PageLink>
        </span>
        <span>
          Rates from the <PageLink href="/catch-rate-estimator">catch rate estimator</PageLink>
        </span>
      </footer>
    </>
  );
}
