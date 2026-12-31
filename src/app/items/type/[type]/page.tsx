import { notFound } from 'next/navigation';
import React from 'react';

import { CheeseIcon } from '@/components/game-icons';
import { PageHeader } from '@/components/page-header';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { adventures } from '@/lib/adventures';
import { AdventureBook } from '@/components/adventure-book';
import { JsonLd } from '@/components/json-ld';
import { Link } from '@/components/site-link';

import { compareCheeseNames } from '@/lib/cheese-order';
import { getAllGameItems, getItemDrops, itemSlug, prepareGameData } from '@/lib/game-data';
import {
  CLASSIFICATION_DESCRIPTIONS,
  classificationLabel,
  classificationName,
  itemDisplayName,
  itemSubgroup,
  orderClassifications,
  subgroupLabel,
  subgroupsPresent,
} from '@/lib/item-classifications';
import { pageMetadata, ogCard, notFoundMetadata } from '@/seo';
import { formatNumber } from '@/utils';
import { itemImageUrl } from '@/lib/image-urls';
import { isGearKind } from '@/lib/item-table';
import { baitRows, gearRows, rankTitles } from '@/lib/item-table-rows';

import { BaitTable } from './bait-table';
import { GearTable } from './gear-table';

export const dynamicParams = false;

/**
 * A page per item type, listing every item in it.
 *
 * These exist for crawlers as much as for people: /items is a grid of type cards
 * whose item list is a client-side filter, so without these hubs the only route
 * to the 4,033 item pages is the sitemap — which gets them indexed but passes
 * them no internal link equity. This gives every item page a real link from a
 * real page.
 */
export function generateStaticParams() {
  const present = new Set(getAllGameItems().map((item) => item.classification || 'other'));
  return orderClassifications(present).map((type) => ({ type }));
}

function itemsOfType(type: string) {
  return getAllGameItems()
    .filter((item) => (item.classification || 'other') === type)
    .sort(type === 'bait' ? compareCheeseNames : (a, b) => a.name.localeCompare(b.name));
}

export async function generateMetadata({ params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  const items = itemsOfType(type);
  if (items.length === 0) return notFoundMetadata();

  const label = classificationLabel(type);
  const blurb = CLASSIFICATION_DESCRIPTIONS[type];
  // Name only what the item pages of this type have: collectibles have no stats, and skins seldom drop.
  await prepareGameData(['item-drops.json']);
  const offers = [
    items.some((item) => item.has_stats && typeof item.has_stats === 'object') && 'stats',
    items.some((item) => getItemDrops(item.id).length > 0) && 'drop rates',
    'where to get each one',
  ].filter((part): part is string => Boolean(part));
  const offer = new Intl.ListFormat('en').format(offers);

  return pageMetadata({
    title: `All MouseHunt ${label.toLowerCase()}`,
    description:
      type === 'adventure'
        ? 'Find MouseHunt adventures by rank, with hunting locations, target mice, and past events.'
        : type === 'achievement'
          ? 'Look up the wisdom needed for each title achievement and calculate how many hunts you have left.'
          : `${
              items.length === 1
                ? `${itemDisplayName(items[0])} is the only ${classificationName(type).toLowerCase()} in MouseHunt.`
                : `All ${formatNumber(items.length)} ${label.toLowerCase()} in MouseHunt.`
            }${blurb ? ` ${blurb}` : ''} ${offer.charAt(0).toUpperCase() + offer.slice(1)}.`,
    path: `/items/type/${type}`,
    image: ogCard({
      title: label,
      subtitle: `${formatNumber(items.length)} items`,
      accent: 'blue',
    }),
  });
}

export default async function ItemTypePage({ params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  const items = itemsOfType(type);
  if (items.length === 0) notFound();

  const label = classificationLabel(type);

  const book = type === 'adventure' ? adventures(items) : [];
  const listed = new Set(book.map((entry) => entry.item.type));
  const others = type === 'adventure' ? items.filter((i) => !listed.has(i.type)) : [];
  const ordered = book.length ? [...book.map((entry) => entry.item), ...others] : items;
  // The big types are split into the groups the game uses, each its own section.
  const byGroup = new Map<string, typeof items>();
  for (const item of items) {
    const id = itemSubgroup(item);
    if (id) byGroup.set(id, [...(byGroup.get(id) ?? []), item]);
  }
  const groups =
    byGroup.size > 1 ? subgroupsPresent(type, byGroup.keys()).map((id) => ({ id, items: byGroup.get(id)! })) : null;
  // Weapons, bases, charms, and bait get a table with their stats, prices, and sources, which has its own search.
  const table = isGearKind(type) ? (
    <GearTable kind={type} rows={gearRows(type)} titles={type === 'trinket' ? [] : rankTitles()} />
  ) : type === 'bait' ? (
    <BaitTable rows={baitRows()} />
  ) : null;

  return (
    <div>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: `MouseHunt ${label}`,
          numberOfItems: items.length,
          // Capped: a 1,380-entry list helps no one, and Google reads the first
          // page of it anyway. The links themselves are all in the markup below.
          itemListElement: ordered.slice(0, 100).map((item, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: itemDisplayName(item),
            url: `https://mouse.rip/items/${itemSlug(item.type)}`,
          })),
        }}
      />

      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Items', href: '/items' }, { name: label }]} />

      <PageHeader
        title={label}
        icon={CheeseIcon}
        description={
          book.length ? (
            <>
              {book.filter((e) => !e.archived).length} current adventures by rank and{' '}
              {book.filter((e) => e.archived).length} past adventures.
            </>
          ) : table ? (
            CLASSIFICATION_DESCRIPTIONS[type]
          ) : (
            <>
              {CLASSIFICATION_DESCRIPTIONS[type]}{' '}
              <Link href={`/items?type=${type}`} className="font-semibold text-(--plum) underline underline-offset-2">
                Search or filter
              </Link>
            </>
          )
        }
      />
      {table ? (
        table
      ) : book.length > 0 ? (
        <>
          <AdventureBook entries={book} />
          {others.length > 0 && (
            <>
              <h2 className="mt-8 section-title">Other adventures</h2>
              <ItemColumns items={others} />
            </>
          )}
        </>
      ) : groups ? (
        <>
          <nav aria-label={`${label} by group`} className="mt-6 flex flex-wrap gap-2">
            {groups.map(({ id, items: inGroup }) => (
              <a
                key={id}
                href={`#${id}`}
                className="rounded-full bg-zinc-100 px-3 py-1 text-sm font-medium text-zinc-700 transition hover:bg-pink-50 hover:text-pink-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-pink-950/40 dark:hover:text-pink-300"
              >
                {subgroupLabel(type, id)}
                <span className="ml-1.5 text-xs font-normal tabular-nums">{formatNumber(inGroup.length)}</span>
              </a>
            ))}
          </nav>
          <div className="mt-7 space-y-8">
            {groups.map(({ id, items: inGroup }) => (
              <section key={id} id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-4">
                <h2 id={`${id}-heading`} className="section-title">
                  {subgroupLabel(type, id)}
                  <span className="ml-2 text-xs font-normal text-zinc-500 tabular-nums dark:text-zinc-400">
                    {formatNumber(inGroup.length)}
                  </span>
                </h2>
                <ItemColumns items={inGroup} />
              </section>
            ))}
          </div>
        </>
      ) : (
        <ItemColumns items={items} className="mt-8" />
      )}
    </div>
  );
}

/**
 * The row styles are written once, on the list: a type can have 1,394 rows, and classes repeated on every link,
 * picture, and name were a third of the page.
 */
const ROWS = [
  '[&>li]:break-inside-avoid',
  '[&_a]:flex [&_a]:items-center [&_a]:gap-2 [&_a]:py-1 [&_a]:text-sm [&_a]:text-zinc-600 [&_a]:transition',
  '[&_a:hover]:text-pink-700 dark:[&_a]:text-zinc-400 dark:[&_a:hover]:text-pink-300',
  '[&_img]:size-5 [&_img]:shrink-0 [&_img]:rounded [&_span]:wrap-anywhere',
].join(' ');

function ItemColumns({ items, className }: { items: ReturnType<typeof itemsOfType>; className?: string }) {
  return (
    <ul className={`${className ?? 'mt-3'} columns-1 gap-x-6 min-[28rem]:columns-2 sm:columns-3 lg:columns-4 ${ROWS}`}>
      {items.map((item) => {
        const slug = itemSlug(item.type);
        return (
          <li key={item.id}>
            <Link href={`/items/${slug}`}>
              {/* A plain image, not GameImage: at 20px there is no moving version to swap in, and a component in
                  every row is a lot for the browser to start up. A missing icon leaves its space empty. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={itemImageUrl(slug)} alt="" loading="lazy" />
              <span>{itemDisplayName(item)}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
