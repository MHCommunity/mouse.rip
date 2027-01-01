'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { previousVisit, saveVisit, startVisit } from './list-history';

/** A Show more button takes up as much space as one last result. */
export function resultLimit(total: number, limit: number) {
  return total <= limit + 1 ? total : limit;
}

/**
 * A trip through another list mustn't replace the first one's depth. Remember each history entry
 * separately, including when two visits have identical filters. The prerendered list passes null.
 */
export function useRememberedCount(
  scope: string | null,
  initial: number,
  ready = true,
): [number, (count: number) => void, boolean] {
  const [saved] = useState(() => (scope ? previousVisit(scope) : undefined));
  const [count, setCount] = useState(saved?.count ?? initial);
  const latest = useRef({ scope, count });
  useLayoutEffect(() => {
    latest.current = { scope, count };
  }, [scope, count]);

  const restored = useRef(false);
  useLayoutEffect(() => {
    // Wait for the actual rows. A placeholder has neither the height to scroll nor a position to save.
    if (!ready || !latest.current.scope) return;
    const entry = startVisit();
    if (!restored.current && saved && saved.scope === latest.current.scope) {
      window.scrollTo({ top: saved.scrollY, behavior: 'instant' });
    }
    restored.current = true;
    // By cleanup the browser may already be at the new address and scrolled to the top.
    let scrollY = window.scrollY;
    const onScroll = () => {
      scrollY = window.scrollY;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      const { scope, count } = latest.current;
      if (scope) saveVisit({ entry: entry || scope, scope, count, scrollY });
    };
  }, [ready, saved]);

  return [count, setCount, Boolean(saved && saved.scope === scope)];
}
