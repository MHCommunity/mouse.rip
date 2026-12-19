'use client';

import React, { useEffect } from 'react';

import { Heading } from '@/components/heading';
import { Link } from '@/components/site-link';

const buttonClasses =
  'rounded-lg px-4 py-2 text-sm font-semibold focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-900';

/**
 * Shown in place of a page that threw while rendering, with the sidebar still there to leave by. Without it a
 * single bad value (a response that has changed shape, a script that failed to load after a deploy) blanks the
 * whole page behind the browser's "Application error".
 */
export default function PageError({ error }: { error: unknown }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="max-w-2xl">
      <Heading>Something went wrong on this page</Heading>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className={`${buttonClasses} bg-pink-600 text-white shadow-xs hover:bg-pink-700`}
        >
          Reload the page
        </button>
        <Link
          href="/"
          className="text-sm font-medium text-pink-700 underline underline-offset-2 hover:text-pink-900 dark:text-pink-300 dark:hover:text-pink-200"
        >
          Back to home
        </Link>
      </div>
    </div>
  );
}
