import { notFound } from 'next/navigation';
import React from 'react';

import { CheeseIcon } from '@/components/game-icons';
import { PageHeader } from '@/components/page-header';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { adventures } from '@/lib/adventures';
import { AdventureList } from './adventure-list';
import { adventureArt } from '@/components/adventure-book';
import { JsonLd } from '@/components/json-ld';
import { Heading } from '@/components/heading';
import { GameImage } from '@/components/game-image';
import { categoryGroups } from '@/lib/item-category';
import { TYPE_ART } from '../../type-art';
import { CategoryList } from './category-list';

import { compareCheeseNames } from '@/lib/cheese-order';
import { getAllGameItems, getItemDrops, itemSlug, prepareGameData } from '@/lib/game-data';
import {
  CLASSIFICATION_DESCRIPTIONS,
  classificationLabel,
  classificationName,
  itemDisplayName,
  orderClassifications,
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

const byName = new Intl.Collator('en', { numeric: true });

function itemsOfType(type: string) {
  return getAllGameItems()
    .filter((item) => (item.classification || 'other') === type)
    .sort(
      type === 'bait'
        ? compareCheeseNames
        : (a, b) => {
            // Put named items before the long run of dated event chests.
            return Number(/^\d{4} /.test(a.name)) - Number(/^\d{4} /.test(b.name)) || byName.compare(a.name, b.name);
          },
    );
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
  if (type === 'convertible')
    await prepareGameData(['convertible-contents.json', 'map-relations.json', 'item-found-in.json']);
  const art = TYPE_ART[type];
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

      {art ? (
        <header className="@container mb-5 flex items-center gap-3">
          <GameImage
            src={itemImageUrl(art)}
            width={48}
            height={48}
            className="size-12 shrink-0 object-contain @max-[16rem]:hidden"
          />
          <Heading className="min-w-0 wrap-anywhere @max-[16rem]:[--size-title:1.45rem]">{label}</Heading>
        </header>
      ) : (
        <PageHeader title={label} icon={CheeseIcon} />
      )}
      {table ??
        (book.length ? (
          <AdventureList
            rows={[
              ...book.map((entry) => ({
                name: entry.item.name,
                slug: itemSlug(entry.item.type),
                art: adventureArt(entry),
                group: entry.archived ? 'past-adventures' : entry.rank.id,
                label: entry.archived ? 'Past adventures' : entry.rank.name,
                places: entry.places,
                mice: entry.mice.map((m) => m.name),
                past: entry.archived ? [entry.rank.name, entry.year].filter(Boolean).join(', ') : undefined,
              })),
              ...others.map((item) => ({
                name: itemDisplayName(item),
                slug: itemSlug(item.type),
                art: itemImageUrl(item.type),
                group: 'other-adventures',
                label: 'Other adventures',
                places: [],
                mice: [],
              })),
            ]}
          />
        ) : (
          <CategoryList label={label} groups={categoryGroups(type, items)} />
        ))}
    </div>
  );
}
