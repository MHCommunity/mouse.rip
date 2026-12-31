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

export function WideTable({ className, children }: { className?: string; children: ReactNode }) {
  return <ScrollRegion className={className}>{children}</ScrollRegion>;
}

/**
 * Let keyboard users scroll a table or list in either direction. Watch the contents too, so a shorter list
 * loses its tab stop as soon as it fits. Guide tables take their name from the nearest heading.
 */
export function ScrollRegion({
  id,
  label,
  className,
  children,
}: {
  id?: string;
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [name, setName] = useState<string>();

  useEffect(() => {
    const el = frame.current!;
    const observer = new ResizeObserver(() => {
      const scrolls = el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
      setName(scrolls ? (label ?? nameFor(el)) : undefined);
    });
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => observer.disconnect();
  }, [label]);

  return (
    <div
      ref={frame}
      id={id}
      data-wide-table={label ? undefined : ''}
      role={name ? 'region' : undefined}
      aria-label={name}
      // A box that scrolls has to take focus to be scrolled from the keyboard; the lint rule doesn't know that case.
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={name ? 0 : undefined}
      className={className}
    >
      {children}
    </div>
  );
}
