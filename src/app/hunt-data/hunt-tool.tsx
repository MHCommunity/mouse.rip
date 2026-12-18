import React, { Suspense } from 'react';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { toolArt } from '@/components/field-guide/tools';
import { ToolJsonLd } from '@/components/json-ld';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import type { View } from '@/lib/hunt-data';
import { huntTools } from '@/lib/hunt-tools';
import { pageMetadata } from '@/seo';
import { Records } from './records';

export function huntMetadata(kind: View) {
  const { title, description, slug } = huntTools[kind];
  return pageMetadata({ title: 'MouseHunt ' + title, description, path: '/' + slug });
}

const related: Partial<Record<View, { view: View; lead: string }>> = {
  map: { view: 'mousemaps', lead: 'Looking for one mouse or item? Use' },
  mousemaps: { view: 'map', lead: 'Have a map already? See its clues in' },
  convertible: { view: 'itemconvertibles', lead: 'Looking for one item? Use' },
  itemconvertibles: { view: 'convertible', lead: 'Have a convertible already? See what it holds in' },
  scavenger: { view: 'loot', lead: 'Looking for one item? Use' },
  loot: { view: 'scavenger', lead: 'Have several items to find? Use the' },
};

export function HuntTool({ kind }: { kind: View }) {
  const { title, description, slug } = huntTools[kind];
  const other = related[kind];
  return (
    <div>
      <ToolJsonLd name={title} description={description} path={'/' + slug} />
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: title }]} />
      <PageHeader
        title={title}
        image={toolArt[slug]}
        description={
          <>
            {description}{' '}
            {kind === 'history' && (
              <>
                Her latest sighting and the riddles are on the{' '}
                <PageLink href="/relic-hunter">Relic Hunter page</PageLink>.
              </>
            )}
            {other && (
              <>
                {other.lead} <PageLink href={'/' + huntTools[other.view].slug}>{huntTools[other.view].title}</PageLink>.
              </>
            )}
          </>
        }
      />
      <div className="space-y-7">
        <Suspense fallback={<p role="status">Loading records…</p>}>
          <Records kind={kind} />
        </Suspense>
      </div>
      <p className="mt-8 text-sm text-zinc-600 dark:text-zinc-300">
        Data from <PageLink href="https://www.mhct.win/">MHCT</PageLink> (MouseHunt Community Tools), which collects the
        hunts that players record with its browser extension.
      </p>
    </div>
  );
}
