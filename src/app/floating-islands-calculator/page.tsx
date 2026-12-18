import React from 'react';

import { toolArt } from '@/components/field-guide/tools';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';

import { buildCatalog } from '@/lib/catch-rate/data';
import { getCatchRateData } from '@/lib/game-data';

import { FloatingIslandsCalculator, type Island } from './calculator';
import { ISLAND_TYPES, islandBoss, islandLabel, islandMice } from './island-data';

const SHEET_URL = 'https://docs.google.com/spreadsheets/d/1ZBjxkAWYJNYIQKQrWxcm8FKVCC8B7LQ8A7NK1NNCOfo/edit';

export default function FloatingIslandsCalculatorPage() {
  // Read at build time; only the few dozen island mice reach the browser.
  const catalog = buildCatalog(getCatchRateData());
  const islands: Island[] = ISLAND_TYPES.map((powerType) => ({
    powerType,
    label: islandLabel(powerType),
    low: islandMice(catalog, powerType, 'Low'),
    high: islandMice(catalog, powerType, 'High'),
    lowBoss: islandBoss(catalog, powerType, false),
    highBoss: islandBoss(catalog, powerType, true),
  }));

  return (
    <>
      <Breadcrumbs
        items={[
          { name: 'Home', href: '/' },
          { name: 'Tools', href: '/tools' },
          { name: 'Floating Islands calculator' },
        ]}
      />
      <PageHeader
        image={toolArt['floating-islands-calculator']}
        title="Floating Islands calculator"
        description="Compare Sky Glass, Sky Ore and curd drops for different boards and retreat points."
      />
      <FloatingIslandsCalculator islands={islands} />
      <footer className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-(--muted)">
        <PageLink href="/locations/floating-islands">Mice and loot</PageLink>
        <span>
          Based on 50’s <PageLink href={SHEET_URL}>Floating Islands Sim</PageLink>
        </span>
      </footer>
    </>
  );
}
