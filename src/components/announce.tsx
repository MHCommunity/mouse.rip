'use client';

import React, { useEffect, useState } from 'react';

/**
 * A one-line result for screen readers, spoken once it has stopped changing.
 *
 * The calculators used to mark their whole results panel as a live region. A screen reader then reads out every
 * cell that changed, as bare numbers with no row or column to place them, on each keystroke. This says the answer
 * in a sentence instead; the table is there to explore afterwards.
 */
export function Announce({ children }: { children: string }) {
  // Starts as the first result, so arriving on a page that already has one isn't an announcement.
  const [spoken, setSpoken] = useState(children);
  // Whether the visitor has done anything since this mounted. A result that changes before then was put back from
  // the last visit, which arrives after the first render. It goes on the page without being read out: the paragraph
  // only becomes a live region once the visitor has used the page.
  const [used, setUsed] = useState(false);
  useEffect(() => {
    if (used) return;
    const mark = () => setUsed(true);
    for (const type of FIRST_USE) document.addEventListener(type, mark, true);
    return () => {
      for (const type of FIRST_USE) document.removeEventListener(type, mark, true);
    };
  }, [used]);
  if (!used && spoken !== children) setSpoken(children);
  useEffect(() => {
    if (!used) return;
    const timer = setTimeout(() => setSpoken(children), 600);
    return () => clearTimeout(timer);
  }, [children, used]);

  return (
    <p role={used ? 'status' : undefined} aria-atomic={used ? 'true' : undefined} className="sr-only">
      {spoken}
    </p>
  );
}

/** The events that show a visitor using the page. A screen reader can press a button with a click alone. */
const FIRST_USE = ['keydown', 'pointerdown', 'click', 'input', 'change', 'paste'] as const;
