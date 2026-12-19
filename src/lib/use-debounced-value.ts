'use client';

import { useEffect, useState } from 'react';

/**
 * A value once it has stopped changing for `delay` milliseconds. For work that is wasted on every keystroke, such as
 * filtering a list of thousands or parsing a pasted map.
 */
export function useDebouncedValue<T>(value: T, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
