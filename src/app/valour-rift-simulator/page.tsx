import React from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { ToolJsonLd } from '@/components/json-ld';
import { pageIcons } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import { getCatchRateData } from '@/lib/game-data';
import { valourRiftData } from '@/lib/valour-rift-mice';

import { tool } from './metadata';
import { ValourRiftSimulator } from './simulator';

export { metadata } from './metadata';

const RE_SIM = 'https://docs.google.com/spreadsheets/d/1CxF0BZyUSsfQPNjwgBRNUziWBQUo9PQzTQr1WjlbIKw/edit?usp=sharing';
const AARON_SIM =
  'https://docs.google.com/spreadsheets/d/1ntN6GWsSR6Hq5EUDqHzrT-QBGCDo7_BCKzSdS_R8duA/edit#gid=61828636';

export default function ValourRiftSimulatorPage() {
  // Read at build time; only the tower's mice and attraction rates reach the browser.
  const data = valourRiftData(getCatchRateData());

  return (
    <>
      <ToolJsonLd name={tool.title} description={tool.description} path={tool.path} />
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Valour Rift simulator' }]}
      />
      <PageHeader {...pageIcons['/valour-rift-simulator']} title="Valour Rift simulator" />
      <ValourRiftSimulator data={data} />
      <footer className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-(--muted)">
        <PageLink href="/valour-rift-floors">Valour Rift floors</PageLink>
        <PageLink href="/guides/valour-rift-upgrades-and-simulators">Upgrades and simulators</PageLink>
        <PageLink href="/guides/valour-rift-prestige-push">Prestige push</PageLink>
        <PageLink href="/locations/valour-rift">Mice and loot</PageLink>
        <span>
          Works like <PageLink href={RE_SIM}>Re’s</PageLink> and <PageLink href={AARON_SIM}>Aaron’s</PageLink>{' '}
          simulators
        </span>
      </footer>
    </>
  );
}
