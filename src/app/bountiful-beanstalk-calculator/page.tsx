import React from 'react';
import { CloudIcon } from '@heroicons/react/20/solid';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import beanstalkLootFile from '@/data/generated/beanstalk-loot.json';
import shops from '@/data/generated/shops.json';
import { getCatchRateData } from '@/lib/game-data';
import type { SetupLoot } from '@/types';

import { BountifulBeanstalkCalculator } from './calculator';
import { beanstalkData, beanstalkLoot, beanstalkRecipes, eggPrices } from './data';

export default function BountifulBeanstalkCalculatorPage() {
  // Read at build time; only the Beanstalk's populations, the Physical weapons, and the castle's loot reach the browser.
  const data = beanstalkData(getCatchRateData());
  const { extras, mystery } = beanstalkLoot(beanstalkLootFile as { data_through: string; setups: SetupLoot[] });

  return (
    <>
      <Breadcrumbs
        items={[
          { name: 'Home', href: '/' },
          { name: 'Tools', href: '/tools' },
          { name: 'Bountiful Beanstalk calculator' },
        ]}
      />
      {/* Integration: swap for pageIcons['/bountiful-beanstalk-calculator'] once it's registered. */}
      <PageHeader icon={CloudIcon} title="Bountiful Beanstalk calculator" />
      <BountifulBeanstalkCalculator
        data={data}
        loot={{ extras, mystery }}
        recipes={beanstalkRecipes(shops)}
        prices={eggPrices(shops)}
      />
      <footer className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-(--muted)">
        <PageLink href="/guides/bountiful-beanstalk">Bountiful Beanstalk guide</PageLink>
        <PageLink href="/locations/bountiful-beanstalk">Mice and loot</PageLink>
      </footer>
    </>
  );
}
