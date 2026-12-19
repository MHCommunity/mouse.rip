'use client';

/**
 * What the estimator and Best Setup keep on the device between visits, and the address they leave for sharing.
 * Both pages read a saved value the same way, so the reading, the writing, and the first write to the address are
 * here once.
 */

import { useEffect, useRef, useSyncExternalStore } from 'react';

/** What `useSaved` gives until the browser has read storage: on the server, and on the first render after it. */
export const ON_SERVER = 'server';

export function readSaved(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? '';
  } catch {
    // Storage is blocked (private browsing, say); start fresh.
    return '';
  }
}

export function writeSaved(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Blocked storage only means the next visit starts fresh.
  }
}

const noSubscribe = () => () => {};

/** Something only the browser knows, read on each render, with `onServer` in its place until then. */
export function useBrowserValue(read: () => string, onServer: string): string {
  return useSyncExternalStore(noSubscribe, read, () => onServer);
}

/** What this device saved under a key, '' for nothing. */
export function useSaved(key: string, onServer = ON_SERVER): string {
  return useBrowserValue(() => readSaved(key), onServer);
}

/**
 * Settings picked up from the last visit, or filled out from a link that only named part of them, aren't in the
 * address yet. This puts them there once `ready`, so the address can be copied and shared without touching the form
 * first. After that the page writes the address itself, on each change.
 */
export function useAddressOnce(ready: boolean, query: string, pathname: string) {
  const addressed = useRef(false);
  useEffect(() => {
    if (!ready || addressed.current) return;
    addressed.current = true;
    if (query && query !== window.location.search.slice(1)) {
      window.history.replaceState(null, '', `${pathname}?${query}`);
    }
  }, [ready, query, pathname]);
}
