import React from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { ToolJsonLd } from '@/components/json-ld';
import { pumpIcon } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';

import { QuesoPumpCalculator } from './calculator';
import { tool } from './metadata';

export { metadata } from './metadata';

export default function QuesoPumpCalculatorPage() {
  return (
    <>
      <ToolJsonLd name={tool.title} description={tool.description} path={tool.path} />
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Queso pump calculator' }]}
      />
      <PageHeader {...pumpIcon} title="Queso pump calculator" />
      <QuesoPumpCalculator />
      <footer className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-(--muted)">
        <PageLink href="/guides/queso-canyon">Queso Canyon guide</PageLink>
        <PageLink href="/locations/cantera-quarry">Mice and loot</PageLink>
        <span>Based on fysh’s Queso Canyon Resource Calculator</span>
      </footer>
    </>
  );
}
