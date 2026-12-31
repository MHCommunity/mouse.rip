import React from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { pageIcons } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import { getCatchRateData, getSetupLoot } from '@/lib/game-data';

import { SandCalculator } from './calculator';
import { LOCATION, chargingLoot, sandCalculatorData } from './data';

const SHEET_URL = 'https://docs.google.com/spreadsheets/d/1vs19Prjn2dS3SeRcWVSm0aevy0nVDi16KebHL_nQiMY/edit';

export default function BristleWoodsSandCalculatorPage() {
  // Read at build time; only the Acolyte Chamber's populations and the gear to pick reach the browser.
  const data = sandCalculatorData(getCatchRateData());
  const loot = chargingLoot(getSetupLoot(LOCATION));

  return (
    <>
      <Breadcrumbs
        items={[
          { name: 'Home', href: '/' },
          { name: 'Tools', href: '/tools' },
          { name: 'Bristle Woods Rift sand calculator' },
        ]}
      />
      <PageHeader {...pageIcons['/bristle-woods-sand-calculator']} title="Bristle Woods Rift sand calculator" />
      <SandCalculator data={data} loot={loot} />
      <footer className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-(--muted)">
        <PageLink href="/guides/bristle-woods-rift">Bristle Woods Rift guide</PageLink>
        <PageLink href="/locations/bristle-woods-rift">Mice and loot</PageLink>
        <span>
          Based on Toast’s <PageLink href={SHEET_URL}>Sand Calculator</PageLink>
        </span>
      </footer>
    </>
  );
}
