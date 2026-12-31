import React, { Suspense } from 'react';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { ToolJsonLd } from '@/components/json-ld';
import { pageIcons } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import type { View } from '@/lib/hunt-data';
import { huntTools } from '@/lib/hunt-tools';
import type { OgCardAccent, OgCardIcon } from '@/lib/og-signature';
import { ogCard, pageMetadata } from '@/seo';
import { Records } from './records';

/** Each lookup's social card: its name on an icon tile, as the other tools have. */
const cards: Record<View, { icon: OgCardIcon; accent: OgCardAccent }> = {
  mouse: { icon: 'trending-up', accent: 'emerald' },
  loot: { icon: 'trophy', accent: 'orange' },
  scavenger: { icon: 'map', accent: 'amber' },
  map: { icon: 'map', accent: 'blue' },
  mousemaps: { icon: 'map-pin', accent: 'sky' },
  convertible: { icon: 'sparkles', accent: 'violet' },
  itemconvertibles: { icon: 'sparkles', accent: 'rose' },
};

export function huntMetadata(kind: View) {
  const { title, metaTitle, metaDescription, slug } = huntTools[kind];
  return pageMetadata({
    title: metaTitle,
    description: metaDescription,
    path: '/' + slug,
    image: ogCard({ title, ...cards[kind] }),
  });
}

const related: Partial<Record<View, { view: View; lead: string }>> = {
  map: { view: 'mousemaps', lead: 'Looking for one mouse or item? Use' },
  mousemaps: { view: 'map', lead: 'Have a map already? See its clues in' },
  convertible: { view: 'itemconvertibles', lead: 'Looking for one item? Use' },
  itemconvertibles: { view: 'convertible', lead: 'Have a convertible already? See what it holds in' },
  scavenger: { view: 'loot', lead: 'Looking for one item? Use' },
  loot: { view: 'scavenger', lead: 'Have several items to find? Use the' },
};

/** A second line under the lookup's lead, pointing to the guide or planner that goes further. */
const further: Partial<Record<View, React.ReactNode>> = {
  map: (
    <>
      New to treasure maps? Read the <PageLink href="/guides/treasure-maps">treasure maps guide</PageLink>.
    </>
  ),
  mousemaps: (
    <>
      New to treasure maps? Read the <PageLink href="/guides/treasure-maps">treasure maps guide</PageLink>.
    </>
  ),
  convertible: (
    <>
      The <PageLink href="/guides/treasure-maps#chests-and-auras">treasure maps guide</PageLink> explains the chests
      that maps give.
    </>
  ),
  loot: (
    <>
      To rank places by your own trap’s catch rate, use the{' '}
      <PageLink href="/item-farming-planner">item farming planner</PageLink>.
    </>
  ),
  scavenger: (
    <>
      To rank places by your own trap’s catch rate, use the{' '}
      <PageLink href="/item-farming-planner">item farming planner</PageLink>.
    </>
  ),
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
        {...pageIcons[`/${slug}`]}
        description={
          other && (
            <>
              {other.lead} <PageLink href={'/' + huntTools[other.view].slug}>{huntTools[other.view].title}</PageLink>.
              {further[kind] && <> {further[kind]}</>}
            </>
          )
        }
      />
      {/* Tall enough for the footer to start off screen, so results arriving don't push it down. */}
      <div className="min-h-[70svh] space-y-7">
        <Suspense
          fallback={
            <p role="status" className="text-sm text-muted-foreground">
              Loading records…
            </p>
          }
        >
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
