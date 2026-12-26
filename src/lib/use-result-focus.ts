'use client';

import { useLayoutEffect, useRef } from 'react';

/** After expanding a list of results, continue at the first new result. Restoring a list on Back leaves focus alone. */
export function useResultFocus<T extends HTMLElement>(limit: number, selector = 'a', loading = false) {
  const listRef = useRef<T>(null);
  const trigger = useRef<Element | null>(null);
  const pending = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (loading) return;
    const index = pending.current;
    pending.current = null;
    // The user may have moved on while another page loaded.
    if (index === null || (document.activeElement !== document.body && document.activeElement !== trigger.current))
      return;
    // Some results have separate desktop and mobile markup. Count only the visible rows.
    const results = listRef.current?.querySelectorAll<HTMLElement>(selector);
    if (!results) return;
    let seen = 0;
    for (const result of results) {
      if (!result.getClientRects().length) continue;
      if (seen++ === index) {
        result.focus();
        break;
      }
    }
  }, [limit, selector, loading]);
  return {
    listRef,
    focusNext: (index = limit) => {
      trigger.current = document.activeElement;
      pending.current = index;
    },
  };
}
