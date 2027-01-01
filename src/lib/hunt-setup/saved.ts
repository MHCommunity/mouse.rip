'use client';

/**
 * What the estimator and Best Setup keep on the device between visits, and the address they leave for sharing.
 */

import { useEffect, useSyncExternalStore } from 'react';

import { replaceQuery } from '../replace-query';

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

/** Null until hydration, distinct from every string that storage or a URL can contain. */
export function useBrowserValue(read: () => string) {
  return useSyncExternalStore<string | null>(noSubscribe, read, () => null);
}

/** What this device saved under a key, '' for nothing. */
export function useSaved(key: string) {
  return useBrowserValue(() => readSaved(key));
}

/**
 * Both the address and the next visit should reproduce the setup the catalog resolved, including defaults
 * missing from a partial link. Wait for the catalog and storage before overwriting either one.
 */
export function useSavedQuery(key: string, query: string, ready = true) {
  useEffect(() => {
    if (!ready) return;
    writeSaved(key, query);
    replaceQuery(query);
  }, [key, query, ready]);
}
