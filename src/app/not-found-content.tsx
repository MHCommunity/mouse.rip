'use client';

import { Link } from '@/components/site-link';

import dynamic from 'next/dynamic';
import React from 'react';

import { Heading } from '@/components/heading';
import { Icon } from '@/components/icon';
import { PageIcon } from '@/components/page-header';
import { pageIcons } from '@/components/page-icons';
import { SearchBar } from '@/components/search/search-button';
import { ToolCard } from '@/components/tool-card';

// The suggestions bring the whole search index with them, and this page's code is loaded on every route.
const NotFoundSuggestions = dynamic(() => import('./not-found-suggestions').then((m) => m.NotFoundSuggestions), {
  ssr: false,
});

const sections: { href: keyof typeof pageIcons; title: string; description: string }[] = [
  {
    href: '/mice',
    title: 'Mice',
    description: 'Every mouse, its minluck, and best cheese',
  },
  {
    href: '/items',
    title: 'Items',
    description: 'Traps, cheese, charms, and loot',
  },
  {
    href: '/minlucks',
    title: 'Minlucks',
    description: 'Luck needed per mouse',
  },
  {
    href: '/guides',
    title: 'Guides',
    description: 'Strategy and how-tos from other hunters',
  },
  {
    href: '/tools',
    title: 'Tools',
    description: 'Calculators, planners, and lookups',
  },
  {
    href: '/locations',
    title: 'Locations',
    description: 'Where to hunt, by region',
  },
  {
    href: '/extensions',
    title: 'Extensions',
    description: 'Browser add-ons that make the game easier',
  },
  {
    href: '/userscripts',
    title: 'Userscripts',
    description: 'Scripts that add features to the game page',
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

      {/* A plain link: the shared Button's link mode breaks prerendering. */}
      <Link
        href="/"
        className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-pink-600 px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-pink-700 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-900"
      >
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
              <ToolCard {...section} icon={<PageIcon {...pageIcons[section.href]} />} />
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
