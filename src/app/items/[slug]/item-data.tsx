import type { baitSources } from '@/lib/economy-data';
import { HEADLINE_PANEL } from '@/components/panel';
import React from 'react';

import { Link } from '@/components/site-link';

import { areaSources, packListings, openingEffects } from '@/lib/item-records';
import { researchEnvelopes } from '@/lib/research-assignments';
import { AssignmentOptions, ResearchSource } from '@/components/research-assignments';
import { DropCaption, DropFigureHeadings, DropFigures, DropLocations } from '@/components/mhct-cells';
import type { ConvertibleRow, FoundInConvertible, ItemDropper, MapRelation } from '@/types';
import { formatCount, formatNumber } from '@/utils';
import { itemImageUrl } from '@/lib/image-urls';
import { Obtain, ItemUses, Salvage } from './item-sources';
import type { getItemSources } from '@/lib/item-sources';
import type { UnlockPart } from '@/lib/recipe-unlocks';
import { ConvertibleContents } from './convertible-contents';
import { SectionHeading } from '@/components/section-heading';
import { ScrollTable } from '@/components/scroll-table';
import { getGameItemBySlug, itemSlug } from '@/lib/game-data';
import { archiveSightings, pastSourceLabel, type pastSources } from '@/lib/past-sources';
import { eventPath, getEvent } from '@/lib/event-records';
import { SourceLink } from '@/components/source-link';
import { GameImage } from '@/components/game-image';

// Common items (Gold, SB+) come from hundreds of openables; listing them all
// makes the page several hundred KB.
// Shown before the "Show all" disclosure, so the ranked drop table isn't pushed down.
const FOUND_IN_PREVIEW = 8;

function DropsTable({ rows }: { rows: ItemDropper[] }) {
  return (
    <ScrollTable
      label="Hunting drops"
      rows={rows.length}
      className="bg-white shadow-xs ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800"
    >
      <table className="w-full text-sm">
        <DropCaption rows={rows} />
        <thead className="bg-zinc-50 text-left text-xs text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium sm:px-4">
              Mouse
            </th>
            <th scope="col" className="px-3 py-2 font-medium sm:px-4">
              Location
            </th>
            <DropFigureHeadings />
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {rows.map((row) => (
            <tr key={row.mouse_slug}>
              <td className="px-3 py-2 align-top sm:px-4">
                <Link href={`/mice/${row.mouse_slug}`} className="row-link">
                  {row.mouse_name}
                </Link>
              </td>
              <DropLocations locations={row.locations} />
              <DropFigures row={row} />
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollTable>
  );
}

/**
 * Everything an item page knows about where it comes from and where it goes.
 *
 * All of it is baked in at build time (see scripts/update-data.js), so it
 * server-renders — the only thing still fetched from the client is the live
 * Markethunt price, inside ConvertibleContents.
 */
export function ItemData({
  itemId,
  bait: { batches, checkMarket },
  itemType,
  itemName,
  sources,
  recipeUnlocks,
  unlocks,
  canObtain,
  obtainHint,
  past,
  contents,
  packRewards,
  isConvertible = false,
  dropTools,
  drops,
  foundIn,
  mapRelations,
  itemSlugs,
}: {
  itemId: number;
  bait: ReturnType<typeof baitSources>;
  itemType: string;
  itemName: string;
  sources: ReturnType<typeof getItemSources>;
  /** Unlock sentences for the recipes that make this item, by recipe type. */
  recipeUnlocks: Record<string, UnlockPart[]>;
  /** Recipes a catch with this item armed helps unlock. */
  unlocks: { type: string; name: string; unlock: UnlockPart[] }[];
  canObtain: boolean;
  obtainHint?: string;
  past?: ReturnType<typeof pastSources.get>;
  contents: ConvertibleRow[];
  packRewards: (FoundInConvertible & { quantity?: number })[];
  /** A convertible with no contents on record still says so, rather than leaving out the section. */
  isConvertible?: boolean;
  dropTools: React.ReactNode;
  drops: ItemDropper[];
  foundIn: FoundInConvertible[];
  mapRelations: MapRelation[];
  /** Slugs for the ids named in `mapRelations`. */
  itemSlugs: Record<number, string>;
}) {
  const area = areaSources[itemType];
  const sighting = archiveSightings.get(itemType);
  const pastEvent = past?.event ? getEvent(past.event) : undefined;
  const listing = packListings[itemType];
  return (
    <div className="mt-10 space-y-10">
      {contents.length > 0 && <ConvertibleContents itemId={itemId} rows={contents} />}
      {isConvertible && contents.length === 0 && !mapRelations.some((row) => row.scrollCase.id === itemId) && (
        <section>
          <SectionHeading id="contents">{openingEffects[itemType] ? 'What it does' : "What's inside"}</SectionHeading>
          {openingEffects[itemType] ? (
            <p className="mt-3 max-w-prose text-sm/6">{openingEffects[itemType]}</p>
          ) : researchEnvelopes.has(itemType) ? (
            <AssignmentOptions type={itemType} />
          ) : packRewards.length ? (
            <>
              <ul className="mt-3 flex flex-wrap gap-3">
                {packRewards.map((reward) => (
                  <li className="flex items-center gap-1 font-semibold" key={reward.id}>
                    {reward.quantity && <>{formatNumber(reward.quantity)} × </>}
                    <SourceChip source={reward} />
                  </li>
                ))}
              </ul>
              {listing?.note && <p className="mt-3 max-w-prose text-sm/6">{listing.note}</p>}
              {listing?.months && (
                <p className="mt-2 text-sm/6">
                  Includes the Lucky Golden Shield for {formatCount(listing.months, 'month')}.
                </p>
              )}
              <p className="mt-2 text-sm text-(--muted)">
                {packRewards[0].quantity ? (
                  'Quantities from the in-game listing.'
                ) : (
                  <>
                    <SourceLink source="mhct" /> recorded these rewards in bulk openings. Individual drop rates are
                    unknown.
                  </>
                )}
              </p>
            </>
          ) : past?.rewards?.length && past.source ? (
            <>
              <PastItems types={past.rewards} />
              <p className="mt-2 max-w-prose text-sm/6 text-(--muted)">
                A{' '}
                <a className="source-link" href={past.source}>
                  hunter’s guide
                </a>{' '}
                lists these possible rewards. The odds are unknown.
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-(--muted)">
              <SourceLink source="mhct" /> has no record of the contents yet.
            </p>
          )}
        </section>
      )}

      {canObtain && (
        <section>
          <SectionHeading id="obtain">How to get it</SectionHeading>
          {area && (
            <p className="mt-3 max-w-prose text-base/7">
              <Link className="source-link" href={area.href}>
                {area.place}
              </Link>
              . {area.method}
              {area.tool && (
                <>
                  {' '}
                  <Link className="source-link" href={area.tool}>
                    Queso pump calculator
                  </Link>
                </>
              )}
            </p>
          )}
          {checkMarket && (
            <p className="mt-3 text-sm/6">
              No potion? Check the Marketplace for listings.{' '}
              <a href="#marketplace" className="source-link">
                Price history
              </a>
            </p>
          )}
          {batches.map((batch) => (
            <p key={batch.kind} className="mt-3 text-sm/6">
              {batch.recipe ? (
                <Link className="source-link" href={'/reference/crafting?item=' + batch.recipe}>
                  Plan crafting batches
                </Link>
              ) : (
                batch.method
              )}
              . <strong>{batch.price}</strong> at shop prices{batch.extra}.
            </p>
          ))}

          {obtainHint && !area && (
            <p className="mt-3 max-w-prose rounded-lg bg-(--caution-bg) px-4 py-3 text-sm/6 text-(--caution) ring-1 ring-(--caution)/20">
              {obtainHint}
            </p>
          )}

          <ResearchSource type={itemType} />
          {past && (
            <p className="mt-3 max-w-prose text-sm/6 text-(--ink)">
              {past.hint}
              {past.source && (
                <>
                  {' '}
                  <a className="source-link" href={past.source}>
                    {pastSourceLabel(past.source)}
                  </a>
                </>
              )}
              {pastEvent && (
                <>
                  {' '}
                  <Link className="source-link" href={eventPath(pastEvent) + '#past-items'}>
                    More {pastEvent.name} items by year
                  </Link>
                </>
              )}
            </p>
          )}
          {past?.related?.length && <PastItems types={past.related} />}
          {sighting && (
            <p className="mt-3 max-w-prose text-sm/6 text-(--ink)">
              In {sighting.year}, <SourceLink source="mhct" /> recorded this item on{' '}
              {sighting.catches.toLocaleString('en-US')} catches of{' '}
              <Link className="source-link" href={'/mice/' + sighting.mouse.replaceAll('_', '-')}>
                {sighting.name}
              </Link>
              .
            </p>
          )}
          <Obtain sources={sources} unlocks={recipeUnlocks} />
          {drops.length > 0 && (
            <div className="mt-5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <h3 className="text-sm font-semibold">{area ? 'Recorded drops' : 'Hunting drops'}</h3>
                {dropTools}
              </div>
              <div className="mt-4">
                <DropsTable rows={drops} />
              </div>
            </div>
          )}
          {foundIn.length > 0 && (
            <div className={drops.length > 0 ? 'mt-8' : 'mt-5'}>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
                Possible rewards from containers you own{' '}
                <span className="font-normal text-zinc-600 dark:text-zinc-400">({formatNumber(foundIn.length)})</span>
              </h3>
              <ul className="mt-3 flex flex-wrap gap-2">
                {foundIn.slice(0, FOUND_IN_PREVIEW).map((source) => (
                  <li key={source.id ?? source.name}>
                    <SourceChip source={source} />
                  </li>
                ))}
              </ul>
              {foundIn.length > FOUND_IN_PREVIEW && (
                <details className="group mt-2">
                  <summary className="inline-flex min-h-9 cursor-pointer items-center rounded-md px-1 text-sm font-medium text-pink-700 hover:text-pink-900 dark:text-pink-300 dark:hover:text-pink-200">
                    <span className="group-open:hidden">
                      Show {formatNumber(foundIn.length - FOUND_IN_PREVIEW)} more
                    </span>
                    <span className="hidden group-open:inline">Show fewer</span>
                  </summary>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {foundIn.slice(FOUND_IN_PREVIEW).map((source) => (
                      <li key={source.id ?? source.name}>
                        <SourceChip source={source} />
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          )}
          <Salvage sources={sources} itemName={itemName} />
        </section>
      )}

      <ItemUses sources={sources} type={itemType} unlocks={unlocks} />

      {mapRelations.length > 0 && <MapRelations itemId={itemId} relations={mapRelations} itemSlugs={itemSlugs} />}
    </div>
  );
}

/**
 * Ties a scroll case to the maps it opens into and the chests those maps award.
 * Renders from whichever side the user arrived on.
 */
function MapRelations({
  itemId,
  relations,
  itemSlugs,
}: {
  itemId: number;
  relations: MapRelation[];
  itemSlugs: Record<number, string>;
}) {
  const isScrollCase = relations[0].scrollCase.id === itemId;

  return (
    <section>
      <SectionHeading id="item-maps">{isScrollCase ? 'Maps it opens' : 'Which map awards it'}</SectionHeading>
      {!isScrollCase && (
        <p className="mt-2 text-sm">
          <Link className="source-link" href="/guides/treasure-maps#chests-and-auras">
            How map chests and auras work
          </Link>
        </p>
      )}
      <div className="mt-4 space-y-3">
        {relations.map((relation) => (
          <div key={`${relation.map.mhctId}-${relation.scrollCase.id}`} className={`p-4 ${HEADLINE_PANEL}`}>
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-semibold tracking-tight text-zinc-900 dark:text-white">{relation.map.name}</span>
              {!isScrollCase && (
                <span className="text-sm text-zinc-600 dark:text-zinc-400">
                  from{' '}
                  <ItemChipLink id={relation.scrollCase.id} name={relation.scrollCase.name} itemSlugs={itemSlugs} />
                </span>
              )}
            </div>
            <ul className="mt-3 flex flex-wrap gap-2">
              {relation.chests.map((chest) => (
                <li key={chest.id}>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm shadow-xs ring-1 transition ${
                      chest.id === itemId
                        ? 'bg-pink-50 text-pink-800 ring-pink-300 dark:bg-pink-950 dark:text-pink-200 dark:ring-pink-800'
                        : 'bg-white text-zinc-700 ring-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-800'
                    }`}
                  >
                    <ItemChipLink id={chest.id} name={chest.name} itemSlugs={itemSlugs} plain={chest.id === itemId} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

/** A map-relation item reference — a link, unless it's the page we're already on. */
function ItemChipLink({
  id,
  name,
  itemSlugs,
  plain,
}: {
  id: number;
  name: string;
  itemSlugs: Record<number, string>;
  plain?: boolean;
}) {
  const slug = itemSlugs[id];
  if (plain || !slug) return <>{name}</>;
  return (
    <Link href={`/items/${slug}`} className="transition hover:text-pink-700 dark:hover:text-pink-300">
      {name}
    </Link>
  );
}

/** A chest or other openable this item comes out of, as a pill with its picture. */
function PastItems({ types }: { types: string[] }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-2">
      {types.map((type) => {
        const slug = itemSlug(type);
        const item = getGameItemBySlug(slug);
        return (
          item && (
            <li key={type}>
              <SourceChip source={{ name: item.name, slug }} />
            </li>
          )
        );
      })}
    </ul>
  );
}

function SourceChip({ source }: { source: { name: string; slug?: string } }) {
  return source.slug ? (
    <Link href={`/items/${source.slug}`} className="pill-link min-h-9">
      <GameImage src={itemImageUrl(source.slug)} className="size-5 shrink-0 rounded" />
      {source.name}
    </Link>
  ) : (
    <span className="pill min-h-9 text-zinc-600 dark:text-zinc-400">{source.name}</span>
  );
}
