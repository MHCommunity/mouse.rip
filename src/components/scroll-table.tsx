'use client';

import clsx from 'clsx';
import React, { useState } from 'react';

/** Tables with more rows than this can reach the 60% height and scroll. */
const SCROLL_ROWS = 10;

/**
 * The frame for a long table: it stops at 60% of the screen's height and scrolls inside itself, keeping the header
 * row in view. The rows scroll under the header, so give the table's <thead> a solid background.
 *
 * A table with more than SCROLL_ROWS rows also gets a "Skip past" link for keyboard users, and its frame takes
 * keyboard focus so it can be scrolled with the arrow keys; `label` names both. Shorter tables get neither, so they
 * don't add tab stops that do nothing. `label` must be unique on the page: it also makes the skip link's target id.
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
  const endId = `${label.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-')}-end`;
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
      <div
        role={long && !open ? 'region' : undefined}
        aria-label={long && !open ? label : undefined}
        // A box that scrolls has to take focus to be scrolled from the keyboard; the lint rule doesn't know that case.
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={long && !open ? 0 : undefined}
        className={clsx(
          // scroll-pt keeps a focused row from landing under the sticky header row (32px tall).
          !open && 'max-h-[60vh]',
          'scroll-pt-10 overflow-auto rounded-2xl focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500 [&_thead]:sticky [&_thead]:top-0 [&_thead]:z-10',
          className,
        )}
      >
        {children}
      </div>
      {long && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="mt-2 min-h-9 text-sm font-medium text-pink-700 underline underline-offset-2 hover:text-pink-900 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500 dark:text-pink-300 dark:hover:text-pink-200"
        >
          {open ? 'Show fewer rows' : `Show all ${rows.toLocaleString('en-US')} rows`}
        </button>
      )}
      {long && <div id={endId} tabIndex={-1} className="focus:outline-hidden" />}
    </>
  );
}
