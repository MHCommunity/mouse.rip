import React from 'react';

import { MoonIcon } from '@heroicons/react/20/solid';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import catchRateData from '@/data/generated/catch-rate.json';
import type { RawCatchRateData } from '@/lib/catch-rate/data';

import { FortRoxCalculator } from './calculator';
import { fortRoxData } from './data';

const SHEET_URL = 'https://docs.google.com/spreadsheets/d/10ifEkCan2L0g3H4qKAbYo1x1a9P47TKryFhGN_ewwCM/edit';

export default function FortRoxCalculatorPage() {
  // Read at build time; only Fort Rox's populations and the gear to pick reach the browser.
  const data = fortRoxData(catchRateData as unknown as RawCatchRateData);

  return (
    <div className="max-w-4xl">
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Fort Rox calculator' }]}
      />
      <PageHeader
        icon={MoonIcon}
        iconClassName="bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300"
        title="Fort Rox calculator"
        description={
          <>
            See how far a night in <PageLink href="/locations/fort-rox">Fort Rox</PageLink> gets before the wall falls,
            how much <PageLink href="/items/howlite-stat-item">Howlite</PageLink> and{' '}
            <PageLink href="/items/blood-stone-stat-item">Bloodstone</PageLink> it brings home, and how many nights your
            next upgrades take. Ported from Toast&apos;s <PageLink href={SHEET_URL}>Fort Rox Calculator</PageLink>{' '}
            spreadsheet. New to the area? Start with the <PageLink href="/guides/fort-rox">Fort Rox guide</PageLink>.
          </>
        }
      />
      <FortRoxCalculator data={data} />
    </div>
  );
}
