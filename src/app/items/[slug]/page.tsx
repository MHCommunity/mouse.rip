import { StatIcon, type Stat } from '@/components/trap-stat';
import { LocationCell } from '@/components/mhct-cells';
import { SourceLink } from '@/components/source-link';
import { adventure, titleAchievement } from '@/lib/adventures';
import { AdventureDetails, RankRequirement } from '@/components/adventure-book';
import { PowerTypeName } from '@/components/power-type';
import { notFound } from 'next/navigation';
import React from 'react';

import { SectionLinks } from '@/components/field-guide/section-links';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { ExternalRefs, wikiUrl } from '@/components/external-refs';
import { Profile } from '@/components/field-guide/profile';
import { Link } from '@/components/site-link';

import { getLocations, getTitles } from '@/lib/site-data';
import {
  estimatorParamFor,
  getAllGameItems,
  getConvertibleContents,
  getPackRewards,
  getConvertiblesContaining,
  getGameItemBySlug,
  getItemDrops,
  getMapRelationsForItem,
  itemSlug,
  itemSlugForId,
  mouseSlug,
  prepareGameData,
} from '@/lib/game-data';
import { ITEM_PAGE_DATA } from '@/lib/game-data-files';
import { descriptionToParagraphs, powerTypeLabel, POWER_TYPE_CHIP } from '@/lib/power-types';
import type { GameItem, GameItemStats, MapRelation } from '@/types';
import { JsonLd } from '@/components/json-ld';
import { itemJsonLd, itemSeo } from '@/lib/entity-seo';
import { itemImageUrl } from '@/lib/image-urls';
import { ogCard, pageMetadata } from '@/seo';
import { formatNumber, titleCase } from '@/utils';
import { itemDisplayName, classificationLabel, classificationName } from '@/lib/item-classifications';
import { baitNotes } from '@/lib/bait-notes';
import { cheeseHunts } from '@/lib/cheese-hunts';
import { researchEnvelopes, researchQuests } from '@/lib/research-assignments';
import { availabilityLabels, itemAvailability } from '@/lib/item-availability';
import { HuntHistory } from './hunt-history';
import { archiveSightings, pastBaitHunts, pastSources } from '@/lib/past-sources';
import { springEggs } from '@/lib/spring-eggs';
import { historicalSources, openingEffects, pastMapSource } from '@/lib/item-records';
import { getItemSources } from '@/lib/item-sources';
import { ItemData } from './item-data';
import { MarketPrice } from './market-price';
import { SectionHeading } from '@/components/section-heading';
import { GameImage } from '@/components/game-image';

export const dynamic = 'force-static';

export function generateStaticParams() {
  return getAllGameItems()
    .filter((item) => ['weapon', 'base', 'bait'].includes(item.classification))
    .map((item) => ({ slug: itemSlug(item.type) }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await prepareGameData(['game-items.json']);
  const item = getGameItemBySlug(slug);
  if (!item) return { title: 'Not Found' };
  await prepareGameData(['item-drops.json', 'convertible-contents.json']);

  const { title, description } = itemSeo(item, {
    contents: item.classification === 'convertible' ? getConvertibleContents(item.id) : [],
    drops: getItemDrops(item.id),
  });
  const cardImage = item?.images ? itemImageUrl(item.type, 'large') : undefined;
  const stats = item.has_stats && typeof item.has_stats === 'object' ? item.has_stats : null;
  const cardSubtitle = stats
    ? [
        stats.power_type ? powerTypeLabel(stats.power_type) : null,
        stats.has_power && stats.power ? `${stats.power_formatted ?? stats.power} power` : null,
        stats.has_luck && stats.luck ? `${stats.luck_formatted ?? stats.luck} luck` : null,
        stats.has_cheese_effect && stats.cheese_effect ? stats.cheese_effect : null,
      ]
        .filter(Boolean)
        .join(', ')
    : '';
  return pageMetadata({
    title,
    description,
    path: `/items/${slug}`,
    image: ogCard({
      title: itemDisplayName(item),
      subtitle: cardSubtitle || undefined,
      image: cardImage,
      accent: 'blue',
    }),
  });
}

/**
 * Slugs for just the ids in this item's map relations — a handful, versus the
 * ~158 KB of a full id → slug map, which a client prop would inline into every
 * one of the 4,033 prerendered item pages.
 */
function slugsForRelations(relations: MapRelation[]): Record<number, string> {
  const slugs: Record<number, string> = {};
  for (const relation of relations) {
    for (const id of [relation.scrollCase.id, ...relation.chests.map((chest) => chest.id)]) {
      const slug = itemSlugForId(id);
      if (slug) slugs[id] = slug;
    }
  }
  return slugs;
}

let itemsByClassification: Map<string, GameItem[]> | null = null;
let skinTargets: Map<string, GameItem> | null = null;

/** All items, grouped by classification. Built once per build, not once per page. */
function itemsWithClassification(classification: string): GameItem[] {
  if (!itemsByClassification) {
    itemsByClassification = new Map();
    for (const item of getAllGameItems()) {
      const key = item.classification;
      const group = itemsByClassification.get(key);
      if (group) group.push(item);
      else itemsByClassification.set(key, [item]);
    }
  }
  return itemsByClassification.get(classification) ?? [];
}

/** How this item's power and luck rank among comparable items (same classification,
 *  and same power type for weapons). */
function rankNote(item: GameItem, stats: GameItemStats): string | null {
  if (item.classification !== 'weapon' && item.classification !== 'base') return null;

  const peers = itemsWithClassification(item.classification).filter((peer) => {
    if (!peer.has_stats || typeof peer.has_stats !== 'object') return false;
    if (item.classification === 'weapon' && peer.has_stats.power_type !== stats.power_type) return false;
    return true;
  });

  const rank = (key: 'power' | 'luck') => {
    const value = stats[key] ?? 0;
    if (!value) return null;
    const higher = peers.filter((peer) => ((peer.has_stats as GameItemStats)[key] ?? 0) > value).length;
    return higher + 1;
  };

  const powerRank = rank('power');
  const luckRank = rank('luck');
  const parts = [powerRank ? `#${powerRank} by power` : null, luckRank ? `#${luckRank} by luck` : null].filter(Boolean);
  if (parts.length === 0) return null;

  const peerLabel =
    item.classification === 'weapon'
      ? `${stats.power_type ? `${powerTypeLabel(stats.power_type)} ` : ''}weapons`
      : 'bases';
  return `${parts.join(' and ')} of ${peers.length} ${peerLabel}`;
}

/** Locations this item can be used in, linked to their pages when we have one. */
function itemEnvironments(item: GameItem): { id: string | null; name: string }[] {
  const environments = item.environment ?? [];
  if (environments.length === 0) return [];

  const locationNames = new Map(
    getLocations().flatMap((region) => region.locations.map((location) => [location.id, location.name] as const)),
  );

  return environments
    .filter((env) => !/^\d+$/.test(env))
    .map((env) => {
      const id = env.replaceAll('_', '-');
      const name = locationNames.get(id);
      if (name) return { id, name };
      return { id: null, name: titleCase(env) };
    });
}

/** For a skin, the weapon it applies to (the item whose skin list contains it). */
function skinTarget(item: GameItem): GameItem | undefined {
  if (!item.is_skin) return undefined;
  if (!skinTargets) {
    skinTargets = new Map();
    for (const peer of getAllGameItems()) {
      if (!peer.has_stats || typeof peer.has_stats !== 'object') continue;
      for (const skin of peer.has_stats.skins ?? []) {
        if (!skinTargets.has(skin)) skinTargets.set(skin, peer);
      }
    }
  }
  return skinTargets.get(item.type);
}

/** How many items of each classification carry each tag, for weighing a shared tag by how rare it is. */
const tagCounts = new Map<string, Map<string, number>>();
function tagCountsFor(classification: string): Map<string, number> {
  let counts = tagCounts.get(classification);
  if (!counts) {
    counts = new Map();
    for (const peer of itemsWithClassification(classification)) {
      for (const tag of new Set(peer.tags ?? [])) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
    tagCounts.set(classification, counts);
  }
  return counts;
}

function statsOf(item: GameItem) {
  return item.has_stats && typeof item.has_stats === 'object' ? item.has_stats : null;
}

/** "Other Tactical weapons" for a weapon, "Related bases" for the rest. */
function relatedTitle(item: GameItem): string {
  const type = statsOf(item)?.power_type;
  return item.classification === 'weapon' && type
    ? `Other ${powerTypeLabel(type)} weapons`
    : `Related ${classificationLabel(item.classification).toLowerCase()}`;
}

/**
 * Items of the same classification that share the most telling tags with this one. A tag on more than a quarter of
 * them ("convertibles", "treasure_chests") says nothing; rarer shared tags count for more.
 */
function relatedItems(item: GameItem): GameItem[] {
  const peers = itemsWithClassification(item.classification);
  // A weapon's nearest match is another of its power type at about the same power.
  const stats = statsOf(item);
  if (item.classification === 'weapon' && stats?.power_type && stats.power) {
    const power = stats.power;
    return peers
      .filter((peer) => peer.id !== item.id && !peer.is_skin && statsOf(peer)?.power_type === stats.power_type)
      .map((peer) => ({ peer, gap: Math.abs((statsOf(peer)?.power ?? 0) - power) }))
      .sort((a, b) => a.gap - b.gap || a.peer.name.localeCompare(b.peer.name))
      .slice(0, 8)
      .map(({ peer }) => peer);
  }
  const counts = tagCountsFor(item.classification);
  const weights = new Map<string, number>();
  for (const tag of new Set(item.tags ?? [])) {
    const count = counts.get(tag) ?? 0;
    if (tag === item.classification || count < 2 || count > peers.length / 4) continue;
    weights.set(tag, Math.log(peers.length / count));
  }
  if (weights.size === 0) return [];

  return peers
    .filter((peer) => peer.id !== item.id)
    .map((peer) => ({
      peer,
      score: [...new Set(peer.tags ?? [])].reduce((sum, tag) => sum + (weights.get(tag) ?? 0), 0),
    }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.peer.name.localeCompare(b.peer.name))
    .slice(0, 8)
    .map(({ peer }) => peer);
}

function ItemStat({ label, value, stat }: { stat?: Stat; label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1 text-xs text-(--muted)">
        {stat && <StatIcon stat={stat} />}
        {label}
      </dt>
      <dd className="mt-1 text-sm font-semibold wrap-anywhere tabular-nums sm:text-base">{value}</dd>
    </div>
  );
}

function ItemStats({ stats }: { stats: GameItemStats }) {
  const rows: React.ReactNode[] = [];

  if (stats.power_type) {
    rows.push(
      <ItemStat
        key="power_type"
        label="Power type"
        value={
          <span
            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${POWER_TYPE_CHIP[stats.power_type] ?? ''}`}
          >
            <PowerTypeName type={stats.power_type} />
          </span>
        }
      />,
    );
  }
  if (stats.has_power)
    rows.push(<ItemStat key="power" stat="power" label="Power" value={stats.power_formatted ?? stats.power} />);
  if (stats.has_power_bonus && stats.power_bonus)
    rows.push(
      <ItemStat key="power_bonus" stat="power_bonus" label="Power bonus" value={stats.power_bonus_formatted} />,
    );
  if (stats.has_attraction_bonus && stats.attraction_bonus)
    rows.push(
      <ItemStat
        key="attraction_bonus"
        stat="attraction_bonus"
        label="Attraction bonus"
        value={stats.attraction_bonus_formatted}
      />,
    );
  if (stats.has_luck && stats.luck)
    rows.push(<ItemStat key="luck" stat="luck" label="Luck" value={stats.luck_formatted ?? stats.luck} />);
  if (stats.has_cheese_effect && stats.cheese_effect)
    rows.push(
      <ItemStat
        key="cheese_effect"
        stat="cheese_effect"
        label="Cheese effect"
        value={
          <span
            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${
              stats.cheese_effect.includes('Fresh')
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                : stats.cheese_effect.includes('Stale')
                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                  : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
            }`}
          >
            {stats.cheese_effect}
          </span>
        }
      />,
    );
  if (stats.min_points)
    rows.push(<ItemStat key="min_points" label="Minimum points" value={formatNumber(stats.min_points)} />);
  if (stats.has_min_title && stats.min_title)
    rows.push(
      <ItemStat
        key="min_title"
        label="Minimum title"
        value={
          <Link
            href="/titles"
            className="font-medium text-zinc-900 underline decoration-zinc-300 underline-offset-2 hover:text-pink-700 hover:decoration-pink-400 dark:text-white dark:decoration-zinc-600 dark:hover:text-pink-300"
          >
            {/* The game stores the title's id ("archduke_archduchess"); show its name. */}
            {getTitles().find((title) => title.id === stats.min_title)?.name ?? titleCase(stats.min_title)}
          </Link>
        }
      />,
    );

  if (rows.length === 0) return null;

  return (
    <dl aria-label="Stats" className="mt-5 grid grid-cols-2 gap-4 border-t border-(--line) pt-4 sm:grid-cols-3">
      {rows}
    </dl>
  );
}

export default async function ItemPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await prepareGameData(['game-items.json']);
  const item = getGameItemBySlug(slug);
  if (!item) notFound();
  await prepareGameData(ITEM_PAGE_DATA);

  const entry = adventure(item);
  const achievement = titleAchievement(item);
  const paragraphs = achievement ? [] : descriptionToParagraphs(item.description);
  const image = item.images ? itemImageUrl(item.type, 'large') : undefined;
  const stats = item.has_stats && typeof item.has_stats === 'object' ? item.has_stats : null;

  // `is_convertible` is false on every item in the catalog, so the classification
  // is the only reliable signal that this opens into something.
  const isConvertible = item.classification === 'convertible';

  // Perks read as green; constraints read as amber, so "Limited edition" doesn't
  // look like a feature.
  const flags: { label: string; limit?: boolean }[] = [
    item.is_tradable ? { label: 'Tradable' } : null,
    item.is_givable ? { label: 'Givable' } : null,
    ...itemAvailability(item.id)
      .filter((key) => key !== 'unknown')
      .map((key) => ({ label: availabilityLabels[key], limit: key === 'limited' || key === 'retired' })),
    item.is_quantity_limited
      ? {
          label:
            item.quantity_limit === 1
              ? 'One per hunter'
              : item.quantity_limit
                ? `Limited to ${formatNumber(item.quantity_limit)}`
                : 'Limited quantity',
          limit: true,
        }
      : null,
  ].filter(Boolean) as { label: string; limit?: boolean }[];

  const ranks = stats ? rankNote(item, stats) : null;
  const estimatorParam = ['weapon', 'base', 'trinket'].includes(item.classification)
    ? estimatorParamFor(item.type)
    : undefined;
  const hunts = item.classification === 'bait' ? cheeseHunts(item.type) : [];
  const environments = entry ? [] : itemEnvironments(item);
  const mapRelations = getMapRelationsForItem(item.id);
  const contents = isConvertible ? getConvertibleContents(item.id) : [];
  const drops = getItemDrops(item.id);
  const opensMap = mapRelations.some((row) => row.scrollCase.id === item.id);
  const foundIn = getConvertiblesContaining(item.id);
  const sources = getItemSources(item.type);
  const past = pastSources.get(item.type);
  const obtainHint =
    item.obtain_hint || historicalSources[item.type] || (!mapRelations.length ? pastMapSource(item) : undefined);
  const egg = springEggs.get(item.type);
  const canObtain = Boolean(
    past ||
    archiveSightings.has(item.type) ||
    obtainHint ||
    item.type === 'library_point_collectible' ||
    researchQuests.has(item.type) ||
    researchEnvelopes.get(item.type)?.points !== undefined ||
    drops.length ||
    foundIn.length ||
    sources.shops.length ||
    sources.recipes.length ||
    sources.store.length ||
    sources.madeWithPotion.length ||
    sources.smashedFrom.length,
  );
  // Bait without a source already says so beside its picture; adventure, title and egg items explain themselves.
  const noSource =
    !canObtain && !mapRelations.length && !entry && !achievement && !egg && item.classification !== 'bait';
  const related = relatedItems(item);
  const skinFor = skinTarget(item);
  const skins = (stats?.has_skins && stats.skins ? stats.skins : [])
    .map((skinType) => getGameItemBySlug(itemSlug(skinType)))
    .filter((skin): skin is GameItem => Boolean(skin));

  return (
    <div>
      <JsonLd data={itemJsonLd(item, { contents, drops }, slug, image)} />

      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Items', href: '/items' }, { name: itemDisplayName(item) }]}
      />

      <Profile
        itemArt
        name={itemDisplayName(item)}
        compact={!stats}
        image={item.images ? itemImageUrl(item.type, 'portrait') : undefined}
        summary={
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/items/type/${item.classification}`}
                title={`All ${classificationLabel(item.classification).toLowerCase()}`}
                className="inline-flex rounded-full bg-white/80 px-2.5 py-0.5 text-xs font-medium text-zinc-700 ring-1 ring-zinc-200 transition hover:ring-2 hover:ring-pink-400 dark:bg-white/5 dark:text-zinc-300 dark:ring-zinc-700"
              >
                {classificationName(item.classification)}
              </Link>
              {flags.map((flag) => (
                <span
                  key={flag.label}
                  className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    flag.limit
                      ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                      : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                  }`}
                >
                  {flag.label}
                </span>
              ))}
            </div>
            {entry && (
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                <Link className="source-link" href={'/titles#' + entry.rank.id}>
                  {entry.rank.name} or higher
                </Link>
                <Link
                  className="source-link"
                  href={'/items/type/adventure#' + (entry.archived ? 'past-adventures' : entry.rank.id)}
                >
                  {entry.archived
                    ? entry.year
                      ? 'Past adventure (' + entry.year + ')'
                      : 'Past adventure'
                    : 'Adventures at this rank'}
                </Link>
              </div>
            )}
            {item.classification === 'bait' && !hunts.length && (
              <p className="mt-3 text-sm text-(--muted)">
                {baitNotes[item.type] ? (
                  <>
                    {baitNotes[item.type]}{' '}
                    {item.type === 'fusion_fondue_cheese' && (
                      <Link className="source-link" href="/mice/m400">
                        How to find M400
                      </Link>
                    )}
                  </>
                ) : (
                  <>
                    {!canObtain && !item.is_tradable && 'No verified source for this cheese. '}The catch rate estimator
                    has no hunting records for it.
                  </>
                )}
              </p>
            )}
            {hunts.length > 0 && (
              <div className="mt-3 text-sm">
                <p className="font-semibold">Check catch rates with {item.name}</p>
                <div className="mt-1 flex flex-wrap gap-x-4">
                  {hunts.slice(0, 4).map((hunt) => (
                    <Link key={hunt.href} className="py-1 source-link" href={hunt.href}>
                      {hunt.name}
                    </Link>
                  ))}
                </div>
                {hunts.length > 4 && (
                  <details className="mt-1">
                    <summary className="cursor-pointer font-semibold text-(--plum)">
                      Show {hunts.length - 4} more locations
                    </summary>
                    <div className="mt-2 flex flex-wrap gap-x-4">
                      {hunts.slice(4).map((hunt) => (
                        <Link key={hunt.href} className="py-1 source-link" href={hunt.href}>
                          {hunt.name}
                        </Link>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            )}
            {skinFor && (
              <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
                A skin for the{' '}
                <Link
                  href={`/items/${itemSlug(skinFor.type)}`}
                  className="font-medium text-pink-700 underline decoration-pink-700/30 underline-offset-2 hover:text-pink-800 hover:decoration-current dark:text-pink-300 dark:decoration-pink-300/40 dark:hover:text-pink-200"
                >
                  {skinFor.name}
                </Link>
                .
              </p>
            )}
          </>
        }
      >
        {(stats || ranks || estimatorParam) && (
          <div className="max-w-lg">
            {stats && <ItemStats stats={stats} />}
            {ranks && <p className="mt-2 text-xs text-zinc-600 tabular-nums dark:text-zinc-400">{ranks}</p>}
            {estimatorParam && (
              <p className="mt-3 text-sm">
                <Link
                  href={`/catch-rate-estimator?${estimatorParam}=${item.type}`}
                  className="font-medium text-pink-700 underline decoration-pink-700/30 underline-offset-2 hover:text-pink-800 hover:decoration-current dark:text-pink-300 dark:decoration-pink-300/40 dark:hover:text-pink-200"
                >
                  Try it in the catch rate estimator
                </Link>
              </p>
            )}
          </div>
        )}
      </Profile>

      <SectionLinks
        sections={[
          entry && ['adventure', 'Hunting locations'],
          achievement && ['rank', 'How to earn this title'],
          egg && ['spring-hunt', 'Spring Egg Hunt'],
          isConvertible &&
            (!opensMap || contents.length > 0) && [
              'contents',
              openingEffects[item.type] && !contents.length ? 'What it does' : "What's inside",
            ],
          (canObtain || noSource) && ['obtain', 'How to get it'],
          Boolean(
            sources.trades.length ||
            sources.ingredientFor.length ||
            sources.potionUses.length ||
            sources.parts.length ||
            sources.discards,
          ) && ['uses', 'Uses'],
          mapRelations.length > 0 && ['item-maps', opensMap ? 'Maps it opens' : 'Which map awards it'],
          !hunts.length && pastBaitHunts.has(item.type) && ['past-hunts', 'Past hunts'],
          item.is_tradable && ['marketplace', 'Marketplace price'],
          environments.length > 0 && ['environments', 'Where to use it'],
          skins.length > 0 && ['skins', 'Skins'],
          paragraphs.length > 0 && ['about-item', entry ? 'From the Adventure Book' : 'From the game'],
        ]}
      />

      {entry && <AdventureDetails entry={entry} />}
      {achievement && <RankRequirement {...achievement} />}
      {egg && (
        <section className="mt-8">
          <SectionHeading id="spring-hunt">Spring Egg Hunt</SectionHeading>
          <p className="mt-3 text-sm/6">
            {egg.instruction}
            {egg.mouse && (
              <>
                {egg.year ? 'Hunters found this egg while catching the ' : 'Catch '}
                <Link href={'/mice/' + mouseSlug(egg.mouse.type)} className="source-link">
                  {egg.mouse.name}
                </Link>
                {egg.areas.length ? ' in ' : '.'}
              </>
            )}
            {egg.year && (
              <>
                {!egg.mouse && 'Hunters found this egg in '}
                {egg.areas.map((area, i, list) => (
                  <React.Fragment key={area}>
                    {i > 0 && (i === list.length - 1 ? ' and ' : ', ')}
                    <LocationCell location={area} />
                  </React.Fragment>
                ))}{' '}
                during the {egg.year} event.
              </>
            )}
          </p>
          <p className="mt-1 text-sm text-(--muted)">
            {egg.year && (
              <>
                Hunt records from <SourceLink source="mhct" />.{' '}
              </>
            )}
            <Link href="/reference/spring-egg-hunt" className="source-link">
              Find other eggs
            </Link>
          </p>
        </section>
      )}
      <ItemData
        itemId={item.id}
        obtainHint={obtainHint}
        past={past}
        packRewards={isConvertible && !contents.length && !opensMap ? getPackRewards(item.id) : []}
        contents={contents}
        isConvertible={isConvertible}
        drops={drops}
        foundIn={foundIn}
        itemType={item.type}
        sources={sources}
        canObtain={canObtain}
        mapRelations={mapRelations}
        itemSlugs={slugsForRelations(mapRelations)}
      />
      {noSource && (
        <section className="mt-8">
          <SectionHeading id="obtain">How to get it</SectionHeading>
          <p className="mt-3 text-sm/6">
            No source recorded.{' '}
            <a className="source-link" href={wikiUrl(item.name)} target="_blank" rel="noopener noreferrer">
              Check MHWiki
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </p>
        </section>
      )}
      {!hunts.length && <HuntHistory type={item.type} />}

      {item.is_tradable && <MarketPrice itemId={item.id} />}

      {environments.length > 0 && (
        <section className="mt-8">
          <SectionHeading id="environments">Where to use it</SectionHeading>
          <div className="mt-3 flex flex-wrap gap-2">
            {environments.map((environment) =>
              environment.id ? (
                <Link
                  key={environment.name}
                  href={`/locations/${environment.id}`}
                  className="inline-flex rounded-full bg-white px-3 py-1.5 text-sm text-zinc-700 ring-1 ring-zinc-200 transition hover:text-pink-700 hover:ring-pink-300 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-800 dark:hover:text-pink-300 dark:hover:ring-pink-800"
                >
                  {environment.name}
                </Link>
              ) : (
                <span
                  key={environment.name}
                  className="inline-flex rounded-full bg-white px-3 py-1.5 text-sm text-zinc-500 ring-1 ring-zinc-200 dark:bg-zinc-900 dark:text-zinc-400 dark:ring-zinc-800"
                >
                  {environment.name}
                </span>
              ),
            )}
          </div>
        </section>
      )}

      {skins.length > 0 && (
        <section className="mt-8">
          <SectionHeading id="skins">Skins</SectionHeading>
          <div className="mt-3 flex flex-wrap gap-2">
            {skins.map((skin) => (
              <Link key={skin.id} href={`/items/${itemSlug(skin.type)}`} className="pill-link">
                {skin.images?.thumbnail && (
                  <GameImage src={itemImageUrl(skin.type)} className="size-6 shrink-0 rounded" />
                )}
                {skin.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      {paragraphs.length > 0 && (
        <section className="mt-10">
          <SectionHeading id="about-item">{entry ? 'From the Adventure Book' : 'From the game'}</SectionHeading>
          <div className="mt-3 max-w-3xl space-y-3 text-base/7 text-pretty text-zinc-600 dark:text-zinc-300">
            {paragraphs.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section className="mt-10">
          <SectionHeading>{relatedTitle(item)}</SectionHeading>
          <ul className="mt-4 flex flex-wrap gap-2">
            {related.map((peer) => (
              <li key={peer.id}>
                <Link href={`/items/${itemSlug(peer.type)}`} className="pill-link">
                  {peer.images?.thumbnail && (
                    <GameImage src={itemImageUrl(peer.type)} className="size-6 shrink-0 rounded" />
                  )}
                  {itemDisplayName(peer)}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ExternalRefs name={item.name} kind="items" id={item.id} tradable={item.is_tradable} type={item.type} />
    </div>
  );
}
