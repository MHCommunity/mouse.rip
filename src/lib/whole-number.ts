import { useEffect, useRef, useState } from 'react';

/**
 * The digits of a whole number as typed. Thousands separators and spaces are dropped, since the game shows "20,741".
 * Undefined for anything else: a decimal point or a minus sign left out would turn 12.5 into 125.
 */
export function wholeNumber(typed: string): string | undefined {
  const digits = typed.replace(/[,\s]/g, '');
  return /^\d*$/.test(digits) ? digits : undefined;
}

export const WHOLE_NUMBERS_ONLY = 'Whole numbers only.';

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
  const accept = (typed: string, set: (digits: string) => void) => {
    const digits = wholeNumber(typed);
    if (digits === undefined) {
      setRefused(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setRefused(false), SHOWN_MS);
    } else set(digits);
  };
  return { refused, accept };
}
