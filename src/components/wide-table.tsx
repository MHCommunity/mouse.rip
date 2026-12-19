'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

/** The heading a table is under, with the table's number when the heading has more than one. */
function nameFor(frame: Element): string {
  let tables = 1;
  // A guide is flat, so the heading is an earlier sibling. A table inside a list or a quote looks one level up.
  for (let scope: Element | null = frame; scope && scope.tagName !== 'MAIN'; scope = scope.parentElement) {
    for (let node = scope.previousElementSibling; node; node = node.previousElementSibling) {
      if (/^H[1-6]$/.test(node.tagName)) {
        const heading = node.textContent?.trim();
        if (!heading) return 'Table';
        return tables > 1 ? `${heading}, table ${tables}` : heading;
      }
      if (node.hasAttribute('data-wide-table')) tables++;
    }
  }
  return 'Table';
}

/**
 * The frame around a table in a guide. A table wider than the frame scrolls sideways inside it. Only then does the
 * frame take keyboard focus, so it can be scrolled with the arrow keys, and become a region named after the heading
 * the table is under. A table that fits gets neither, as in scroll-table.tsx: no tab stop that does nothing, and no
 * page with a dozen regions all called "Table".
 */
export function WideTable({ className, children }: { className?: string; children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const [label, setLabel] = useState<string>();

  useEffect(() => {
    const el = frame.current!;
    // Runs once when it starts watching, then whenever the frame or the table changes width.
    const observer = new ResizeObserver(() => setLabel(el.scrollWidth > el.clientWidth + 1 ? nameFor(el) : undefined));
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={frame}
      data-wide-table=""
      role={label ? 'region' : undefined}
      aria-label={label}
      // A box that scrolls has to take focus to be scrolled from the keyboard; the lint rule doesn't know that case.
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={label ? 0 : undefined}
      className={className}
    >
      {children}
    </div>
  );
}
