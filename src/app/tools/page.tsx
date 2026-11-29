import React from 'react';

import { WrenchIcon } from '@heroicons/react/20/solid';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { SectionHeading } from '@/components/section-heading';
import { ToolCard, type Tint } from '@/components/tool-card';

import { itemImageUrl, locationImageUrl, mouseImageUrl, titleImageUrl } from '@/lib/image-urls';
import { Link } from '@/components/link';
import locations from '@/data/locations.json';
import { getResourcesByCategory } from '@/lib/site-data';
import { pageMetadata } from '@/seo';
import type { LocationRegion, Resource } from '@/types';
import { isInternalPath } from '@/utils';

export const metadata = pageMetadata({
  title: 'MouseHunt Tools',
  description: 'MouseHunt calculators, simulators, and lookups for catch rates, minlucks, and Marketplace prices.',
  path: '/tools',
});

/** The site's own tools, in this order, each with a piece of the game's art. */
const ART: { id: string; image: string; tint: Tint }[] = [
  { id: 'catch-rates', image: itemImageUrl('acronym_weapon'), tint: 'pink' },
  { id: 'best-setup', image: itemImageUrl('infinite_dark_magic_mirror_weapon'), tint: 'violet' },
  { id: 'map-planner', image: itemImageUrl('treasure_map_scroll_case_convertible'), tint: 'amber' },
  { id: 'minlucks', image: '/images/stats/luck.png', tint: 'green' },
  { id: 'rank-up-calculator', image: titleImageUrl('baron_baroness'), tint: 'pink' },
  { id: 'relic-hunter', image: mouseImageUrl('relic_hunter'), tint: 'violet' },
  { id: 'valour-rift-floors', image: locationImageUrl('valour-rift'), tint: 'sky' },
  { id: 'trap-special-effects', image: itemImageUrl('chrome_acronym_weapon'), tint: 'sky' },
  { id: 'essence-calculator', image: '/images/essence/small/icuri.png', tint: 'violet' },
  { id: 'queso-pump-calculator', image: itemImageUrl('queso_pump_egg_convertible'), tint: 'amber' },
  { id: 'moussu-picchu-calculator', image: itemImageUrl('dragonvine_cheese'), tint: 'sky' },
  { id: 'floating-islands-calculator', image: itemImageUrl('floating_islands_cloud_gem_stat_item'), tint: 'sky' },
  { id: 'bristle-woods-sand-calculator', image: itemImageUrl('rift_hourglass_sand_stat_item'), tint: 'violet' },
  { id: 'fort-rox-calculator', image: itemImageUrl('howlite_stat_item'), tint: 'violet' },
  { id: 'furoma-rift-calculator', image: itemImageUrl('rift_battery_piece_crafting_item'), tint: 'green' },
  { id: 'titles', image: titleImageUrl('fabled'), tint: 'pink' },
];

/** The region a location-specific tool belongs to, from the first location it's tagged with. */
function regionOf(item: Resource): LocationRegion | undefined {
  const first = item.locations?.[0];
  if (!first || first === 'all') return undefined;
  return (locations as LocationRegion[]).find((region) => region.locations.some((location) => location.id === first));
}

function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export default function Tools() {
  const items = getResourcesByCategory('tool');
  const art = new Map(ART.map((entry, index) => [entry.id, { ...entry, index }]));
  // Ours in the order above, then any newer ones that haven't been given art yet.
  const byArt = (a: Resource, b: Resource) =>
    (art.get(String(a.id))?.index ?? ART.length) - (art.get(String(b.id))?.index ?? ART.length);
  // Tools for one area get their own section, grouped by region, so the kingdom-wide ones stand apart.
  const regional = new Map<string, { region: LocationRegion; tools: Resource[] }>();
  for (const item of items) {
    const region = regionOf(item);
    if (!region) continue;
    const group = regional.get(region.id) ?? { region, tools: [] };
    group.tools.push(item);
    regional.set(region.id, group);
  }
  const isRegional = (item: Resource) => regionOf(item) !== undefined;
  const onSite = items.filter((item) => isInternalPath(item.url) && !isRegional(item)).sort(byArt);
  const elsewhere = items.filter((item) => !isInternalPath(item.url) && !isRegional(item));
  const regionGroups = [...regional.values()].sort((a, b) => a.region.name.localeCompare(b.region.name));

  // Cards under a region's h3 take h4, so heading navigation nests them under their region.
  const card = (item: Resource, headingLevel: 3 | 4 = 3) => {
    const entry = art.get(String(item.id));
    const external = isInternalPath(item.url) ? undefined : (item.source ?? hostnameOf(item.url));
    return (
      <li key={item.id}>
        <ToolCard
          href={item.url}
          title={item.name}
          description={item.description}
          image={entry?.image}
          tint={entry?.tint}
          external={external}
          headingLevel={headingLevel}
        />
      </li>
    );
  };

  return (
    <div>
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Tools' }]} />
      <PageHeader
        title="MouseHunt tools"
        description="Calculators and lookups for planning your next hunt: ones that work anywhere, then ones for a single area, then the community’s favorites on other sites."
        count={items.length}
        countLabel="tools"
        icon={WrenchIcon}
        iconClassName="bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
      />

      <section aria-labelledby="tools-here">
        <SectionHeading id="tools-here">On mouse.rip</SectionHeading>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{onSite.map((item) => card(item))}</ul>
      </section>

      {regionGroups.length > 0 && (
        <section aria-labelledby="tools-by-area" className="mt-12">
          <SectionHeading id="tools-by-area">For one area</SectionHeading>
          <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
            Each location’s page also lists the guides and scripts written for it.
          </p>
          {regionGroups.map(({ region, tools }) => (
            <div key={region.id} className="mt-6">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
                <Link
                  href={`/regions/${region.id}`}
                  className="hover:text-pink-700 focus:outline-hidden focus-visible:underline dark:hover:text-pink-300"
                >
                  {region.name}
                </Link>
              </h3>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {tools.sort(byArt).map((item) => card(item, 4))}
              </ul>
            </div>
          ))}
        </section>
      )}

      {elsewhere.length > 0 && (
        <section
          aria-labelledby="tools-elsewhere"
          className="mt-12 rounded-3xl bg-zinc-50 p-5 ring-1 ring-zinc-200/70 sm:p-6 dark:bg-white/[0.03] dark:ring-zinc-800"
        >
          <SectionHeading id="tools-elsewhere">On other sites</SectionHeading>
          <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
            Built and run by other hunters. These open in a new tab.
          </p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{elsewhere.map((item) => card(item))}</ul>
        </section>
      )}
    </div>
  );
}
