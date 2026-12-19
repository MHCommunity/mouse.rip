'use client';

import { buttonVariants } from '@/components/ui/button-variants';
import React, { useEffect } from 'react';

import { Heading } from '@/components/heading';
import { Link } from '@/components/site-link';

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
        <button type="button" className={buttonVariants()} onClick={() => window.location.reload()}>
          Reload the page
        </button>
        <Link href="/" className={buttonVariants({ variant: 'link' })}>
          Back to home
        </Link>
      </div>
    </div>
  );
}
