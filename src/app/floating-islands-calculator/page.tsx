import React from 'react';

import { CloudIcon } from '@heroicons/react/20/solid';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';

import catchRateData from '@/data/generated/catch-rate.json';
import { buildCatalog, type RawCatchRateData } from '@/lib/catch-rate/data';

import { FloatingIslandsCalculator, type Island } from './calculator';
import { ISLAND_TYPES, islandBoss, islandLabel, islandMice } from './island-data';

const SHEET_URL = 'https://docs.google.com/spreadsheets/d/1ZBjxkAWYJNYIQKQrWxcm8FKVCC8B7LQ8A7NK1NNCOfo/edit';

export default function FloatingIslandsCalculatorPage() {
  // Read at build time; only the few dozen island mice reach the browser.
  const catalog = buildCatalog(catchRateData as unknown as RawCatchRateData);
  const islands: Island[] = ISLAND_TYPES.map((powerType) => ({
    powerType,
    label: islandLabel(powerType),
    low: islandMice(catalog, powerType, 'Low'),
    high: islandMice(catalog, powerType, 'High'),
    lowBoss: islandBoss(catalog, powerType, false),
    highBoss: islandBoss(catalog, powerType, true),
  }));

  return (
    <div className="max-w-3xl">
      <Breadcrumbs
        items={[
          { name: 'Home', href: '/' },
          { name: 'Tools', href: '/tools' },
          { name: 'Floating Islands calculator' },
        ]}
      />
      <PageHeader
        icon={CloudIcon}
        iconClassName="bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300"
        title="Floating Islands calculator"
        description={
          <>
            Pick your island and board in the <PageLink href="/locations/floating-islands">Floating Islands</PageLink>{' '}
            to see how many hunts it takes to reach and catch the warden or Paragon, and how much Sky Glass, Sky Ore,
            and curd you&apos;d bring home for each place you could retreat. Ported from 50&apos;s{' '}
            <PageLink href={SHEET_URL}>Floating Islands Sim</PageLink> spreadsheet.
          </>
        }
      />
      <FloatingIslandsCalculator islands={islands} />
    </div>
  );
}
