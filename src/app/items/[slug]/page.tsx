import { StatIcon, type Stat } from '@/components/trap-stat';
import { LocationCell } from '@/components/mhct-cells';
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
import { PartOfEvent } from '@/app/events/part-of-event';

import {
  estimatorParamFor,
  getAllGameItems,
  getCatchRateData,
  getConvertibleContents,
  getConvertiblesContaining,
  getGameItemBySlug,
  getItemDrops,
  itemSlug,
  itemSlugForId,
  mouseSlug,
  mayHaveSlug,
  prepareGameData,
} from '@/lib/game-data';
import { ITEM_PAGE_DATA } from '@/lib/game-data-files';
import { descriptionToParagraphs, powerTypeLabel, POWER_TYPE_CHIP } from '@/lib/power-types';
import type { GameItem, GameItemStats, MapRelation } from '@/types';
import { JsonLd } from '@/components/json-ld';
import { itemJsonLd, itemSeo } from '@/lib/entity-seo';
import { itemPageIndexable } from '@/lib/item-index';
import { itemImageUrl } from '@/lib/image-urls';
import { ogCard, pageMetadata, notFoundMetadata } from '@/seo';
import { formatCount, formatNumber, parseItemSet } from '@/utils';
import { titleName } from '@/lib/title-details';
import { itemDisplayName, classificationLabel, classificationName } from '@/lib/item-classifications';
import { baitNotes } from '@/lib/bait-notes';
import { itemDetails } from '@/lib/item-details';
import { researchEnvelopes, researchQuests } from '@/lib/research-assignments';
import { HuntHistory } from './hunt-history';
import { archiveSightings, pastSources } from '@/lib/past-sources';
import { springEggs, type EggRecord } from '@/lib/spring-eggs';
import { baitSources } from '@/lib/economy-data';
import { areaSources, historicalSources, openingEffects, pastMapSource } from '@/lib/item-records';
import { ChestPastMaps } from '@/components/upstream-facts';
import { pastMapsForChest } from '@/lib/upstream-data';
import { getItemSources } from '@/lib/item-sources';
import { itemEnvironments, rankNote, relatedItems, relatedTitle, skinTarget } from '@/lib/item-relations';
import { ItemData } from './item-data';
import { MarketPrice } from './market-price';
import { SectionHeading } from '@/components/section-heading';
import { GameImage } from '@/components/game-image';
import { buildCatalog, type Catalog } from '@/lib/catch-rate/data';
import { miceAttractedByCharm, miceAttractedByCheese, spotEstimatorLink } from '@/lib/item-attraction';
import { gearEffects } from '@/lib/gear-effects';
import { recipeUnlock, recipesUnlockedBy, type UnlockPart } from '@/lib/recipe-unlocks';
import { GUIDE_BODIES, guideMentions, guideSectionIds } from '@/lib/guide-mentions';
import { POWER_TYPES } from '@/lib/power-types';
import { AttractedMice, ATTRACTED_LIMIT } from './attracted-mice';
import { itemTools } from '@/lib/item-tools';
import { GearEffects } from './gear-effects';

export const dynamic = 'force-static';

/** Sections named beside a guide that mentions the item; the guide link covers the rest. */
const GUIDE_SECTIONS = 3;

const ACCENT_LINK =
  'font-medium text-pink-700 underline decoration-pink-700/30 underline-offset-2 hover:text-pink-800 hover:decoration-current dark:text-pink-300 dark:decoration-pink-300/40 dark:hover:text-pink-200';

export function generateStaticParams() {
  return getAllGameItems()
    .filter((item) => ['weapon', 'base', 'bait'].includes(item.classification))
    .map((item) => ({ slug: itemSlug(item.type) }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!(await mayHaveSlug('items', slug))) return notFoundMetadata();
  await prepareGameData(['game-items.json']);
  const item = getGameItemBySlug(slug);
  if (!item) return notFoundMetadata();
  await prepareGameData(ITEM_PAGE_DATA);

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
  const metadata = pageMetadata({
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
  return itemPageIndexable(item)
    ? metadata
    : { ...metadata, alternates: { canonical: '/items/' + slug }, robots: { index: false, follow: true } };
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

// The catch rate tools' data, for the mice a cheese or charm attracts and the estimator links beside them. Built once
// per build worker or Worker isolate, and only on the server.
let rateCatalog: Catalog | undefined;
function catchRateCatalog(): Catalog {
  rateCatalog ??= buildCatalog(getCatchRateData());
  return rateCatalog;
}

/** The trap progression guide's section for a power type, when it has one: "#arcane". */
let progressionSections: Set<string> | undefined;
function progressionSection(powerType: string | undefined): string | undefined {
  if (!powerType) return undefined;
  progressionSections ??= guideSectionIds(GUIDE_BODIES['trap-progression'] ?? '');
  return progressionSections.has(powerType) ? powerType : undefined;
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
          (POWER_TYPES as readonly string[]).includes(stats.power_type) ? (
            <Link
              href={`/reference/power-types/${stats.power_type}`}
              title={`${powerTypeLabel(stats.power_type)} power: mice, hunting spots, and traps`}
              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium transition hover:ring-2 hover:ring-pink-400 ${POWER_TYPE_CHIP[stats.power_type] ?? ''}`}
            >
              <PowerTypeName type={stats.power_type} />
            </Link>
          ) : (
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${POWER_TYPE_CHIP[stats.power_type] ?? ''}`}
            >
              <PowerTypeName type={stats.power_type} />
            </span>
          )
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
            {titleName(stats.min_title)}
          </Link>
        }
      />,
    );

  if (rows.length === 0) return null;

  return (
    <dl
      aria-label="Stats"
      className="mt-5 grid grid-cols-2 gap-4 border-t border-(--line) pt-4 sm:grid-cols-[repeat(auto-fit,minmax(7.5rem,1fr))]"
    >
      {rows}
    </dl>
  );
}

/** Where hunters found a Spring Egg Hunt egg: the mouse that dropped it, the areas, and the year, as far as known. */
function EggSighting({ egg }: { egg: EggRecord }) {
  const { mouse, areas, year } = egg;
  if (!mouse && !areas.length && !year) return null;
  const places = areas.length > 0 && (
    <>
      {' in '}
      {areas.map((area, i, list) => (
        <React.Fragment key={area}>
          {i > 0 && (i < list.length - 1 ? ', ' : list.length > 2 ? ', and ' : ' and ')}
          <LocationCell location={area} />
        </React.Fragment>
      ))}
    </>
  );
  const when = year ? ' during the ' + year + ' event.' : '.';
  if (!mouse)
    return (
      <>
        Hunters found this egg{places}
        {when}
      </>
    );
  const mouseLink = (
    <Link href={'/mice/' + mouseSlug(mouse.type)} className="source-link">
      {mouse.name}
    </Link>
  );
  return year ? (
    <>
      Hunters found this egg while catching the {mouseLink}
      {places}
      {when}
    </>
  ) : (
    <>
      Catch {mouseLink}
      {places}.
    </>
  );
}

export default async function ItemPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!(await mayHaveSlug('items', slug))) notFound();
  await prepareGameData(['game-items.json']);
  const item = getGameItemBySlug(slug);
  if (!item) notFound();
  await prepareGameData(ITEM_PAGE_DATA);

  const entry = adventure(item);
  const achievement = titleAchievement(item);
  // A trap set's bonuses get their own section, so the description stops where the game's text does.
  const { description: ownDescription, set: itemSet } = parseItemSet(item.description ?? '');
  const paragraphs = achievement ? [] : descriptionToParagraphs(ownDescription);
  const image = item.images ? itemImageUrl(item.type, 'large') : undefined;
  const stats = item.has_stats && typeof item.has_stats === 'object' ? item.has_stats : null;

  // `is_convertible` is false on every item in the catalog, so the classification
  // is the only reliable signal that this opens into something.
  const { hunts, pastHunts, mapRelations, opensMap, isConvertible, contents, packRewards } = itemDetails(item);

  const flags: { label: string; limit?: boolean }[] = [
    item.is_tradable ? { label: 'Tradable' } : null,
    item.is_givable ? { label: 'Givable' } : null,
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
  const environments = entry ? [] : itemEnvironments(item);
  const tools = itemTools(item);
  const drops = getItemDrops(item.id);
  const foundIn = getConvertiblesContaining(item.id);
  const sources = getItemSources(item.type);
  const past = pastSources.get(item.type);
  const obtainHint =
    item.obtain_hint || historicalSources[item.type] || (!mapRelations.length ? pastMapSource(item) : undefined);
  const egg = springEggs.get(item.type);
  const canObtain = Boolean(
    areaSources[item.type] ||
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
  const pastMaps = pastMapsForChest(item.type);
  const description = paragraphs.length > 0 && (
    <div className="mt-3 max-w-3xl space-y-3 text-base/7 text-pretty text-zinc-600 dark:text-zinc-300">
      {paragraphs.map((paragraph, index) => (
        <p key={index}>{paragraph}</p>
      ))}
    </div>
  );
  const foldDescription = item.classification === 'bait' && canObtain;
  const noSource =
    !canObtain &&
    !mapRelations.length &&
    !pastMaps.length &&
    !entry &&
    !achievement &&
    !egg &&
    item.classification !== 'bait';
  const related = relatedItems(item);
  const skinFor = skinTarget(item);
  const skins = (stats?.has_skins && stats.skins ? stats.skins : [])
    .map((skinType) => getGameItemBySlug(itemSlug(skinType)))
    .filter((skin): skin is GameItem => Boolean(skin));

  const isCharm = item.classification === 'trinket';
  const catalog = item.classification === 'bait' || isCharm ? catchRateCatalog() : undefined;
  const attracted = !catalog
    ? []
    : isCharm
      ? miceAttractedByCharm(catalog, item.type)
      : miceAttractedByCheese(catalog, item.type);
  const attractedRows = catalog
    ? attracted.slice(0, ATTRACTED_LIMIT).map((mouse) => ({
        ...mouse,
        href: spotEstimatorLink(catalog, mouse.type, mouse.spots[0])?.href,
      }))
    : [];
  const effects = ['weapon', 'base', 'trinket'].includes(item.classification) ? gearEffects(item.type) : [];
  const recipeUnlocks: Record<string, UnlockPart[]> = {};
  for (const recipe of sources.recipes) {
    const unlock = recipeUnlock(recipe.type);
    if (unlock) recipeUnlocks[recipe.type] = unlock;
  }
  // A recipe for this item already shows its unlock under "How to get it".
  const unlocks = recipesUnlockedBy(item.type).filter(
    (recipe) => !sources.recipes.some((source) => source.type === recipe.type),
  );
  const mentions = guideMentions('items', slug);
  // The trap progression guide is organised by power type. A weapon it names is already linked under "Mentioned in".
  const progression =
    item.classification === 'weapon' && !mentions.some(({ guide }) => guide.slug === 'trap-progression')
      ? progressionSection(stats?.power_type)
      : undefined;
  const setupLinks = item.classification === 'weapon' || item.classification === 'base';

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
            <PartOfEvent item={item} />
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
                    {!canObtain && !item.is_tradable && 'No verified source for this cheese. '}No hunts recorded in the
                    catch rate estimator.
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
                      Show {hunts.length - 4} more {hunts.length === 5 ? 'location' : 'locations'}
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
        {(stats || ranks || estimatorParam || setupLinks) && (
          <div>
            {stats && <ItemStats stats={stats} />}
            {ranks && <p className="mt-2 text-xs text-zinc-600 tabular-nums dark:text-zinc-400">{ranks}</p>}
            {(estimatorParam || setupLinks) && (
              <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {estimatorParam && (
                  <Link href={`/catch-rate-estimator?${estimatorParam}=${item.type}`} className={ACCENT_LINK}>
                    Try it in the catch rate estimator
                  </Link>
                )}
                {setupLinks && (
                  <Link href="/best-setup" className={ACCENT_LINK}>
                    Compare setups
                  </Link>
                )}
                {progression && stats?.power_type && (
                  <Link href={`/guides/trap-progression#${progression}`} className={ACCENT_LINK}>
                    {powerTypeLabel(stats.power_type)} trap progression
                  </Link>
                )}
              </p>
            )}
          </div>
        )}
      </Profile>

      <SectionLinks
        sections={[
          paragraphs.length > 0 &&
            !foldDescription && ['about-item', entry ? 'From the Adventure Book' : 'Description'],
          itemSet && ['item-set', itemSet.name],
          entry && ['adventure', 'Hunting locations'],
          achievement && ['rank', 'How to earn this title'],
          egg && ['spring-hunt', 'Spring Egg Hunt'],
          isConvertible &&
            (!opensMap || contents.length > 0) && [
              'contents',
              openingEffects[item.type] && !contents.length ? 'What it does' : "What's inside",
            ],
          (canObtain || noSource) && ['obtain', 'How to get it'],
          tools.length > 0 && ['tools', 'Tools'],
          Boolean(
            sources.trades.length ||
            sources.ingredientFor.length ||
            sources.potionUses.length ||
            sources.parts.length ||
            sources.discards ||
            unlocks.length,
          ) && ['uses', 'Uses'],
          mapRelations.length > 0 && ['item-maps', opensMap ? 'Maps it opens' : 'Which map awards it'],
          pastMaps.length > 0 && ['past-maps', 'Maps that award it'],
          attracted.length > 0 && ['attracted', 'Mice it attracts'],
          pastHunts && ['past-hunts', 'Past hunts'],
          item.is_tradable && ['marketplace', 'Marketplace price'],
          environments.length > 0 && ['environments', 'Where to use it'],
          effects.length > 0 && ['trap-effects', 'Trap effects'],
          skins.length > 0 && ['skins', 'Skins'],
          mentions.length > 0 && ['guides', 'Mentioned in guides'],
        ]}
      />

      {description &&
        (foldDescription ? (
          <details id="about-item" className="mt-4">
            <summary className="cursor-pointer font-semibold text-(--plum)">Description</summary>
            {description}
          </details>
        ) : (
          <section className="mt-10">
            <SectionHeading id="about-item">{entry ? 'From the Adventure Book' : 'Description'}</SectionHeading>
            {description}
          </section>
        ))}

      {itemSet && (
        <section className="mt-8">
          <SectionHeading id="item-set">{itemSet.name}</SectionHeading>
          {itemSet.required && <p className="mt-3 text-sm/6">Pieces: {itemSet.required}.</p>}
          <dl className="mt-3 grid gap-3 text-sm/6 sm:grid-cols-2 lg:grid-cols-3">
            {itemSet.bonuses.map(({ pieces, effects }) => (
              <div key={pieces} className="rounded-xl border border-(--line) bg-(--panel) p-4">
                <dt className="font-semibold">With {pieces} pieces</dt>
                <dd>
                  <ul className="mt-1 list-disc pl-5">
                    {effects.map((effect) => (
                      <li key={effect}>{effect}</li>
                    ))}
                  </ul>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {entry && <AdventureDetails entry={entry} />}
      {achievement && <RankRequirement {...achievement} />}
      {egg && (
        <section className="mt-8">
          <SectionHeading id="spring-hunt">Spring Egg Hunt</SectionHeading>
          <p className="mt-3 text-sm/6">
            {egg.instruction}
            {egg.instruction && (egg.mouse || egg.year || egg.areas.length > 0) && ' '}
            <EggSighting egg={egg} />
          </p>
          <p className="mt-1 text-sm text-(--muted)">
            <Link href="/reference/spring-egg-hunt" className="source-link">
              Find other eggs
            </Link>
          </p>
        </section>
      )}
      <ItemData
        bait={baitSources(item)}
        itemId={item.id}
        obtainHint={obtainHint}
        past={past}
        packRewards={packRewards}
        contents={contents}
        isConvertible={isConvertible}
        drops={drops}
        foundIn={foundIn}
        itemType={item.type}
        itemName={item.name}
        sources={sources}
        recipeUnlocks={recipeUnlocks}
        unlocks={unlocks}
        canObtain={canObtain}
        mapRelations={mapRelations}
        itemSlugs={slugsForRelations(mapRelations)}
      />
      <ChestPastMaps type={item.type} />
      {noSource && (
        <section className="mt-8">
          <SectionHeading id="obtain">How to get it</SectionHeading>
          <p className="mt-3 text-sm/6">
            {item.is_tradable ? 'Original source unknown. Check the Marketplace for listings.' : 'No source recorded.'}{' '}
            <a className="source-link" href={wikiUrl(item.name)} target="_blank" rel="noopener noreferrer">
              Check MHWiki
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </p>
        </section>
      )}
      {tools.length > 0 && (
        <section className="mt-8">
          <SectionHeading id="tools">Tools</SectionHeading>
          <ul className="mt-3 flex flex-wrap gap-2">
            {tools.map((tool) => (
              <li key={tool.href}>
                <Link href={tool.href} className="pill-link">
                  {tool.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {attracted.length > 0 && (
        <AttractedMice itemName={item.name} mice={attractedRows} total={attracted.length} charm={isCharm} />
      )}
      {pastHunts && <HuntHistory type={item.type} />}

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

      {effects.length > 0 && <GearEffects effects={effects} />}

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

      {mentions.length > 0 && (
        <section className="mt-8">
          <SectionHeading id="guides">Mentioned in guides</SectionHeading>
          <details open={mentions.length <= 3}>
            <summary className="mt-2 cursor-pointer text-sm">View {formatCount(mentions.length, 'guide')}</summary>
            <ul className="mt-3 space-y-1 text-sm/6">
              {mentions.map(({ guide, sections }) => (
                <li key={guide.slug}>
                  <Link href={guide.href} className="source-link">
                    {guide.name}
                  </Link>
                  {sections.length > 0 && (
                    <span className="text-(--muted)">
                      {' ('}
                      {sections.slice(0, GUIDE_SECTIONS).map((section, index) => (
                        <React.Fragment key={section.id}>
                          {index > 0 && ', '}
                          <a href={`${guide.href}#${section.id}`} className="link-quiet">
                            {section.title}
                          </a>
                        </React.Fragment>
                      ))}
                      {sections.length > GUIDE_SECTIONS &&
                        `, and ${formatCount(sections.length - GUIDE_SECTIONS, 'more section')}`}
                      {')'}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </details>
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
