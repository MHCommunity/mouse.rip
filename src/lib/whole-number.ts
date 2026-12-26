import { useCallback, useEffect, useRef, useState } from 'react';

import { wholeNumberSoFar } from './parse-whole-number';

// Server code imports the parser from parse-whole-number.ts: this file has a hook in it, which only a client
// component can import.
export { WHOLE_NUMBERS_ONLY, wholeNumber } from './parse-whole-number';

/** How long the reason stays up. The next key pressed is usually a digit, which would otherwise hide it at once. */
const SHOWN_MS = 4000;

/**
 * For a form's whole-number fields. Typing or pasting something else leaves the field as it was, and `refused` says
 * to show why for a few seconds.
 */
export function useWholeNumbers() {
  const [refused, setRefused] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const refuse = useCallback(() => {
    setRefused(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setRefused(false), SHOWN_MS);
  }, []);
  const accept = (typed: string, set: (digits: string) => void) => {
    const digits = wholeNumberSoFar(typed);
    if (digits === undefined) refuse();
    else set(digits);
  };
  return { refused, refuse, accept };
}
