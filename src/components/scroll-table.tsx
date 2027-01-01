'use client';

import clsx from 'clsx';
import React, { useId, useState } from 'react';
import { ScrollRegion } from '@/components/wide-table';
import { Button } from '@/components/ui/button';

/** Tables with more rows than this can reach the 60% height and scroll. */
const SCROLL_ROWS = 10;

/**
 * The frame for a long table: it stops at 60% of the screen's height and scrolls inside itself, keeping the header
 * row in view. The rows scroll under the header, so give the table's <thead> a solid background.
 *
 * Long tables get a skip link. Any table that still scrolls, even after expansion, needs a keyboard stop.
 *
 * The frame ends on a row and a phone shows no scrollbar, so a long table looks like a short one. The button under
 * it says how many rows there are and opens the frame to its full height.
 */
export function ScrollTable({
  label,
  rows,
  className,
  children,
}: {
  label: string;
  rows: number;
  className?: string;
  children: React.ReactNode;
}) {
  const long = rows > SCROLL_ROWS;
  const [open, setOpen] = useState(false);
  const id = useId();
  const endId = `${id}-end`;
  return (
    <>
      {long && (
        <a
          href={`#${endId}`}
          className="sr-only focus:not-sr-only focus:mb-2 focus:inline-block focus:rounded-md focus:px-1 focus:text-sm focus:font-medium focus:text-pink-700 focus:ring-2 focus:ring-pink-500 focus:outline-hidden dark:focus:text-pink-300"
        >
          Skip past the table: {label}
        </a>
      )}
      <ScrollRegion
        id={long ? id : undefined}
        label={label}
        className={clsx(
          // scroll-pt keeps a focused row from landing under the sticky header row (32px tall).
          !open && 'max-h-[60vh]',
          'relative scroll-pt-10 overflow-auto rounded-(--radius-panel) focus-visible:outline-ring [&_thead]:sticky [&_thead]:top-0 [&_thead]:z-10',
          className,
        )}
      >
        {children}
      </ScrollRegion>
      {long && (
        <Button
          variant="link"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
          className="mt-2 px-0"
        >
          {open ? 'Show fewer rows' : `Show all ${rows.toLocaleString('en-US')} rows`}
        </Button>
      )}
      {long && <div id={endId} tabIndex={-1} className="focus:outline-hidden" />}
    </>
  );
}
