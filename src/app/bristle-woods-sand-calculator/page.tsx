import React from 'react';

import { ClockIcon } from '@heroicons/react/20/solid';

import { Breadcrumbs } from '@/components/breadcrumbs';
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
    <div className="max-w-4xl">
      <Breadcrumbs
        items={[
          { name: 'Home', href: '/' },
          { name: 'Tools', href: '/tools' },
          { name: 'Bristle Woods Rift sand calculator' },
        ]}
      />
      <PageHeader
        icon={ClockIcon}
        iconClassName="bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300"
        title="Bristle Woods Rift sand calculator"
        description={
          <>
            Work out how much <PageLink href="/items/rift-hourglass-sand-stat-item">Time Sand</PageLink> it takes to
            charge the Obelisk, drain the <PageLink href="/mice/rift-acolyte">Absolute Acolyte</PageLink>, and catch him
            in the <PageLink href="/locations/bristle-woods-rift">Bristle Woods Rift</PageLink> Acolyte Chamber, for one
            run or all the way to a box tier. Ported from Toast&apos;s{' '}
            <PageLink href={SHEET_URL}>Sand Calculator</PageLink> spreadsheet.
          </>
        }
      />
      <SandCalculator data={data} loot={loot} />
    </div>
  );
}
