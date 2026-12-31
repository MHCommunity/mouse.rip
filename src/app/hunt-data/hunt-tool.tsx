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

const related: Partial<Record<View, View>> = {
  map: 'mousemaps',
  mousemaps: 'map',
  convertible: 'itemconvertibles',
  itemconvertibles: 'convertible',
  scavenger: 'loot',
  loot: 'scavenger',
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
            <span className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <PageLink href={'/' + huntTools[other].slug}>{huntTools[other].title}</PageLink>
              {(kind === 'map' || kind === 'mousemaps') && (
                <PageLink href="/guides/treasure-maps">Treasure maps guide</PageLink>
              )}
            </span>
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
        Hunts recorded by players with <PageLink href="https://www.mhct.win/">MHCT</PageLink> (MouseHunt Community
        Tools).
      </p>
    </div>
  );
}
