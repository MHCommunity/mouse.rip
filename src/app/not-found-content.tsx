'use client';

import { buttonVariants } from '@/components/ui/button-variants';
import { Link } from '@/components/site-link';

import dynamic from 'next/dynamic';
import React from 'react';

import { Heading } from '@/components/heading';
import { Icon } from '@/components/icon';
import { SearchBar } from '@/components/search/search-button';
import { ToolCard } from '@/components/tool-card';
import { itemImageUrl, mouseImageUrl } from '@/lib/image-urls';

// The suggestions bring the whole search index with them, and this page's code is loaded on every route.
const NotFoundSuggestions = dynamic(() => import('./not-found-suggestions').then((m) => m.NotFoundSuggestions), {
  ssr: false,
});

// Game artwork, as on the tools page: one picture a section, so the cards are told apart at a glance.
const sections: { href: string; title: string; description: string; image: string }[] = [
  {
    href: '/mice',
    title: 'Mice',
    description: 'Every mouse, its minluck, and best cheese',
    image: mouseImageUrl('glazed'),
  },
  {
    href: '/items',
    title: 'Items',
    description: 'Traps, cheese, charms, and loot',
    image: itemImageUrl('super_brie_cheese'),
  },
  {
    href: '/minlucks',
    title: 'Minlucks',
    description: 'Luck needed per mouse',
    image: '/images/stats/luck.png',
  },
  {
    href: '/guides',
    title: 'Guides',
    description: 'Strategy and how-tos from other hunters',
    image: itemImageUrl('treasure_map_scroll_case_convertible'),
  },
  {
    href: '/tools',
    title: 'Tools',
    description: 'Calculators, planners, and lookups',
    image: '/images/field-guide/wooden-base-with-target.png',
  },
  {
    href: '/locations',
    title: 'Locations',
    description: 'Where to hunt, by region',
    image: '/images/field-guide/gnawnia-map.webp',
  },
  {
    href: '/extensions',
    title: 'Extensions',
    description: 'Browser add-ons that make the game easier',
    image: '/images/field-guide/mousehunt-improved.png',
  },
  {
    href: '/userscripts',
    title: 'Userscripts',
    description: 'Scripts that add features to the game page',
    image: itemImageUrl('spellbook_base', 'large'),
  },
];

/**
 * The not-found page's content. A client component, because Next.js puts the root not-found page into every page's
 * payload: as a server component its whole tree, cards and all, was stored and sent with each of the site's
 * thousands of pages. As a client component each page carries only a reference to it.
 */
export function NotFoundContent() {
  return (
    <div className="max-w-3xl py-12">
      <Heading>Page not found</Heading>

      <div className="mt-6 max-w-2xl">
        <SearchBar />
      </div>

      <Link href="/" className={buttonVariants({ variant: 'outline', className: 'mt-6' })}>
        <Icon name="home" className="size-4" />
        Back to home
      </Link>

      <NotFoundSuggestions />

      <nav aria-labelledby="jump-heading" className="mt-12">
        <h2 id="jump-heading" className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Browse mouse.rip
        </h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {sections.map((section) => (
            <li key={section.href}>
              <ToolCard {...section} />
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
