'use client';

import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/20/solid';
import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import styles from './directory-filters.module.css';

export const ScrollFilters = createContext(false);

type RowProps = { label: string; value: string | null; children: ReactNode };

export function FilterRow(props: RowProps) {
  const scrolling = useContext(ScrollFilters);
  return scrolling ? <ScrollingFilters {...props} /> : props.children;
}

function ScrollingFilters({ label, value, children }: RowProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const [back, setBack] = useState(false);
  const [forward, setForward] = useState(false);
  const showArrows = back || forward;

  function updateEdges() {
    const el = viewport.current!;
    // Compare with the full strip, including the space taken up by both arrows.
    const overflow = el.scrollWidth > el.parentElement!.clientWidth + 1;
    setBack(overflow && el.scrollLeft > 1);
    setForward(overflow && el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  }

  useLayoutEffect(() => {
    const el = viewport.current!;
    const row = el.firstElementChild!;
    // Only move the row, never the page. Leave manual scrolling alone until the
    // selection or available space changes.
    function revealSelection() {
      const selected = row.querySelector('[aria-pressed="true"], [aria-current="page"]');
      if (selected) {
        const bounds = el.getBoundingClientRect();
        const pill = selected.getBoundingClientRect();
        if (pill.left < bounds.left + 16 || pill.right > bounds.right - 16) {
          el.scrollLeft += pill.left + pill.width / 2 - bounds.left - bounds.width / 2;
        }
      }
      updateEdges();
    }
    const resize = new ResizeObserver(revealSelection);
    resize.observe(el);
    resize.observe(row);
    revealSelection();
    return () => resize.disconnect();
  }, [label, value, showArrows]);

  function move(direction: -1 | 1) {
    const el = viewport.current!;
    const { left, right } = el.getBoundingClientRect();
    const pills = Array.from(el.querySelectorAll('[data-slot="directory-option"]'), (pill) =>
      pill.getBoundingClientRect(),
    );
    // Start the next view with the first clipped option, even when widths vary.
    const next =
      direction === 1
        ? pills.find((pill) => pill.right > right - 16)
        : pills.reverse().find((pill) => pill.left < left + 16);
    const offset = next && (direction === 1 ? next.left - left - 16 : next.right - right + 16);
    el.scrollBy({
      left: offset && offset * direction > 1 ? offset : direction * el.clientWidth * 0.8,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }

  return (
    <div className={styles.strip}>
      {showArrows && (
        <button
          type="button"
          className={styles.arrow}
          aria-label={`Scroll ${label} left`}
          disabled={!back}
          onClick={() => move(-1)}
        >
          <ChevronLeftIcon aria-hidden="true" />
        </button>
      )}
      <div className={styles.viewport} ref={viewport} onScroll={updateEdges} data-back={back} data-forward={forward}>
        {children}
      </div>
      {showArrows && (
        <button
          type="button"
          className={styles.arrow}
          aria-label={`Scroll ${label} right`}
          disabled={!forward}
          onClick={() => move(1)}
        >
          <ChevronRightIcon aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
