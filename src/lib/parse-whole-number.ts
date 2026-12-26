// The parser by itself, with no React in it, so a route handler or a server component can use it. The form hook that
// goes with it is in whole-number.ts.

/**
 * The digits of a whole number as typed. Thousands separators and spaces are dropped, since the game shows "20,741".
 * Undefined for anything else: a decimal point or a minus sign left out would turn 12.5 into 125.
 */
export function wholeNumber(typed: string): string | undefined {
  const value = typed.trim();
  if (/^\d*$/.test(value)) return value;
  // A comma can also be a decimal mark. Only strip separators in groups of three.
  if (/^\d{1,3}(?:,\d{3})+$/.test(value) || /^\d{1,3}(?:\p{Zs}\d{3})+$/u.test(value)) {
    return value.replace(/[,\s]/g, '');
  }
}

export const WHOLE_NUMBERS_ONLY = 'Whole numbers only.';
