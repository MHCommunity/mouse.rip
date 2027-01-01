'use client';

import { useEffect, useRef } from 'react';

/** Reveal saved or shared settings. Clearing the last field mustn't close the panel under the cursor. */
export function useRevealFields(active: boolean) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (active && ref.current) ref.current.open = true;
  }, [active]);
  return ref;
}
