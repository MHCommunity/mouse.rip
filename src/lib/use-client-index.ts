'use client';

import { useEffect, useState } from 'react';

/** A fixed index from client-index, requested only when needed. Its loader already shares in-flight requests. */
export function useClientIndex<T>(load: () => Promise<T>, enabled = true) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);

  // Closing and reopening search (or clearing and reapplying a filter) also retries a failed load.
  if (!enabled && failed) setFailed(false);

  useEffect(() => {
    if (!enabled || data !== null || failed) return;
    let active = true;
    load().then(
      (loaded) => active && setData(loaded),
      () => active && setFailed(true),
    );
    return () => {
      active = false;
    };
  }, [load, enabled, data, failed]);

  return { data, failed, retry: () => setFailed(false) };
}
