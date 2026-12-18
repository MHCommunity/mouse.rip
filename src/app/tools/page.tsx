import { PageHeader } from '@/components/page-header';
import React from 'react';
import { CollectionJsonLd } from '@/components/json-ld';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { toolArt } from '@/components/field-guide/tools';
import { getLocations, getResourcesByCategory } from '@/lib/site-data';
import { pageMetadata } from '@/seo';
import { itemImageUrl } from '@/lib/image-urls';
import { isInternalPath } from '@/utils';
import { interactiveReferences } from '@/lib/reference';
import { ToolDirectory } from './tool-directory';

export const metadata = pageMetadata({
  title: 'MouseHunt Tools',
  description:
    'Find MouseHunt calculators, map planners, loot and convertible lookups, event timers and regional tools.',
  path: '/tools',
});

const aliases: Record<string, string[]> = {
  'catch-rates': ['cre'],
  'best-setup': ['setup optimizer'],
  'valour-rift-floors': ['vr', 'vrift'],
  'moussu-picchu-calculator': ['mopi'],
  'bristle-woods-sand-calculator': ['bwr', 'bwrift', 'time sand'],
  'floating-islands-calculator': ['fi'],
  'furoma-rift-calculator': ['frift'],
  'fort-rox-calculator': ['frox'],
};
const groups = [
  {
    name: 'Hunting',
    ids: [
      'catch-rates',
      'best-setup',
      'mouse-attraction',
      'minlucks',
      'rank-up-calculator',
      'trap-special-effects',
      'trap-progression',
    ],
  },
  { name: 'Maps', ids: ['map-planner', 'scavenger-map-planner', 'map-clues', 'maps-by-clue'] },
  {
    name: 'Loot',
    ids: ['loot-drops', 'convertible-contents', 'convertibles-by-item', 'crafting', 'currencies', 'cheese'],
  },
  {
    name: 'Trackers',
    ids: ['relic-hunter', 'relic-hunter-history', 'event-countdown', 'location-timers', 'titles', 'mhct-stats'],
  },
];

export default function Tools() {
  const regions = getLocations();
  const items = getResourcesByCategory('tool')
    .concat(
      interactiveReferences.map(({ name, description, href, slug }) => ({
        name,
        description,
        url: href,
        id: slug,
        category: 'tool',
      })),
    )
    .map((item) => {
      const region = regions.find((r) => r.locations.some((l) => l.id === item.locations?.[0]));
      const external = isInternalPath(item.url) ? undefined : (item.source ?? new URL(item.url).hostname);
      const group = groups.find((g) => g.ids.includes(item.id));
      return {
        ...item,
        tags: [...(item.tags ?? []), ...(aliases[item.id] ?? []), ...(item.locations ?? [])],
        external,
        region: !external && region ? { id: region.id, name: region.name } : undefined,
        image: Object.hasOwn(toolArt, item.id)
          ? toolArt[item.id as keyof typeof toolArt]
          : interactiveReferences.find((entry) => entry.slug === item.id)?.image,
        group: external ? 'Other sites' : region ? 'By region' : (group?.name ?? 'Hunting'),
        order: group?.ids.indexOf(item.id) ?? Number.MAX_SAFE_INTEGER,
      };
    })
    .sort((a, b) => a.order - b.order);
  return (
    <>
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Tools' }]} />
      <CollectionJsonLd
        name="MouseHunt tools"
        path="/tools"
        entries={items.filter((item) => !item.external).map((item) => ({ name: item.name, path: item.url }))}
      />
      <PageHeader title="MouseHunt tools" count={items.length} countLabel="tools" image={itemImageUrl('acronym_weapon', 'large')} />
      <ToolDirectory items={items} groups={[...groups.map((g) => g.name), 'By region', 'Other sites']} />
    </>
  );
}
