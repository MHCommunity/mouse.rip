import React from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { ToolJsonLd } from '@/components/json-ld';
import { essenceIcon } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';

import { EssenceCalculator } from './calculator';
import { tool } from './metadata';

export { metadata } from './metadata';

export default function EssenceCalculatorPage() {
  return (
    <>
      <ToolJsonLd name={tool.title} description={tool.description} path={tool.path} />
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Essence calculator' }]}
      />
      <PageHeader
        {...essenceIcon}
        title="Essence calculator"
        description={
          <>
            Enter your essence counts or copy them from the{' '}
            <PageLink href="https://www.mousehuntgame.com/inventory.php?tab=crafting&sub_tab=crafting_table">
              Crafting Table
            </PageLink>{' '}
            and paste them anywhere on this page.
          </>
        }
      />
      <EssenceCalculator />
    </>
  );
}
