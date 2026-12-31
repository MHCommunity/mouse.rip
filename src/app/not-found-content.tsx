'use client';

import { buttonVariants } from '@/components/ui/button-variants';
import { Link } from '@/components/site-link';

import dynamic from 'next/dynamic';
import React from 'react';

import { Heading } from '@/components/heading';
import { Icon } from '@/components/icon';
import { SearchBar } from '@/components/search/search-button';

// The suggestions bring the whole search index with them, and this page's code is loaded on every route.
const NotFoundSuggestions = dynamic(() => import('./not-found-suggestions').then((m) => m.NotFoundSuggestions), {
  ssr: false,
});

export function NotFoundContent() {
  return (
    <div className="max-w-2xl">
      <Heading>Page not found</Heading>

      <SearchBar className="mt-6" />

      <Link href="/" className={buttonVariants({ variant: 'outline', className: 'mt-6' })}>
        <Icon name="home" className="size-4" />
        Back to home
      </Link>

      <NotFoundSuggestions />
    </div>
  );
}
