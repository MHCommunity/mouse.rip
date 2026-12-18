import React from 'react';

import { toolArt } from '@/components/field-guide/tools';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import { getCatchRateData, getItemDrops } from '@/lib/game-data';

import { FortRoxCalculator } from './calculator';
import { fortRoxData, fortRoxLoot } from './data';

const SHEET_URL = 'https://docs.google.com/spreadsheets/d/10ifEkCan2L0g3H4qKAbYo1x1a9P47TKryFhGN_ewwCM/edit';

export default function FortRoxCalculatorPage() {
  // Read at build time; only Fort Rox's populations and the gear to pick reach the browser.
  const data = fortRoxData(getCatchRateData());
  const loot = fortRoxLoot(getItemDrops);

  return (
    <>
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Fort Rox calculator' }]}
      />
      <PageHeader
        image={toolArt['fort-rox-calculator']}
        title="Fort Rox calculator"
        description="Estimate how long your wall will last and plan your next upgrades."
      />
      <FortRoxCalculator data={data} loot={loot} />
      <footer className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-(--muted)">
        <PageLink href="/guides/fort-rox">Fort Rox guide</PageLink>
        <PageLink href="/locations/fort-rox">Mice and loot</PageLink>
        <span>
          Based on Toast’s <PageLink href={SHEET_URL}>Fort Rox spreadsheet</PageLink>
        </span>
      </footer>
    </>
  );
}
