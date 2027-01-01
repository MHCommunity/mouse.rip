'use client';

import { useSyncExternalStore } from 'react';

const query = '(width < 40rem)';
function subscribe(listener: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}

/** Match the small-screen breakpoint while keeping server rendering deterministic. */
export function useNarrowScreen() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}
