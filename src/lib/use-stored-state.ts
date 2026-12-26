'use client';

import { MAX_PLAN_LENGTH, planFromLink } from './result-export';
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';

const noSubscribe = () => () => {};

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    // Storage is blocked (private browsing, say); start fresh.
    return null;
  }
}

/**
 * State that this device remembers between visits. The saved value arrives after hydration, so the server's render
 * and the first client render agree; `parse` gets whatever JSON is stored and returns undefined to ignore it.
 */
export function useStoredState<T>(
  key: string,
  fallback: T,
  parse: (saved: unknown) => T | undefined,
  plan = false,
): [T, (next: T | ((current: T) => T)) => void] {
  const stored = useSyncExternalStore(
    noSubscribe,
    () => (plan ? window.location.search : '') + '#' + (read(key) ?? ''),
    () => null,
  );
  const saved = useMemo(() => {
    if (!stored) return undefined;
    try {
      const split = stored.indexOf('#');
      return planFromLink(stored.slice(0, split), parse) ?? parse(JSON.parse(stored.slice(split + 1)));
    } catch {
      // Something other than our JSON is stored under the key.
      return undefined;
    }
  }, [stored, parse]);
  const [edited, setEdited] = useState<T | undefined>(undefined);

  useEffect(() => {
    if (edited === undefined) return;
    const json = JSON.stringify(edited);
    let persisted = false;
    try {
      window.localStorage.setItem(key, json);
      persisted = true;
    } catch {
      // An existing shared link can still carry the edits when storage is unavailable.
    }
    if (!plan) return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has('plan')) return;
    // A malformed link falls back to the local form. Never put those local entries into the address.
    if (!persisted && json.length <= MAX_PLAN_LENGTH && planFromLink(url.search, parse) !== undefined) {
      url.searchParams.set('plan', json);
    } else {
      url.searchParams.delete('plan');
    }
    if (url.href !== window.location.href) window.history.replaceState(null, '', url);
  }, [key, edited, plan, parse]);

  const set = useCallback(
    (next: T | ((current: T) => T)) =>
      setEdited((previous) => {
        const current = previous ?? saved ?? fallback;
        return typeof next === 'function' ? (next as (current: T) => T)(current) : next;
      }),
    // A fallback is a fresh literal each render; only the saved value matters here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [saved],
  );

  return [edited ?? saved ?? fallback, set];
}

/** Only calculator forms read and update the shared plan in the address. */
export function useStoredPlan<T>(key: string, fallback: T, parse: (saved: unknown) => T | undefined) {
  return useStoredState(key, fallback, parse, true);
}
