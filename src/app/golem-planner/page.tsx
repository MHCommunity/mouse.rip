import React from 'react';

import { GiftIcon } from '@heroicons/react/20/solid';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import { SOURCES } from '@/lib/golem-planner';

import { GolemPlanner } from './planner';

export default function GolemPlannerPage() {
  return (
    <>
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Golem planner' }]}
      />
      <PageHeader icon={GiftIcon} title="Golem planner" />
      <GolemPlanner />
      <footer className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-(--muted)">
        <PageLink href="/guides/great-winter-hunt">Great Winter Hunt guide</PageLink>
        <PageLink href="/locations/golem-workshop">Golem Workshop</PageLink>
        <span>
          Golem tables from <PageLink href={SOURCES.event}>MHWiki’s Great Winter Hunt 2026 page</PageLink>, rarity
          labels from <PageLink href={SOURCES.rarity}>mhwiki-tools</PageLink>
        </span>
      </footer>
    </>
  );
}
