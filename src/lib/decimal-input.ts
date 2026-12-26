import { wholeNumber } from './parse-whole-number';

/** Keep incomplete or malformed input visible for correction. Never drop a sign or join two numbers. */
export function decimalInput(typed: string, kind: 'percent' | 'average' | 'wisdom'): string {
  let value = typed.trim();
  if (kind === 'percent' && /\d\s*%$/.test(value)) value = value.slice(0, -1).trimEnd();
  // Wisdom can be copied from a game total with thousands separators, including a fractional part.
  if (kind === 'wisdom') {
    const [whole, fraction, extra] = value.split('.');
    const digits = wholeNumber(whole);
    if (digits && extra === undefined && (fraction === undefined || /^\d*$/.test(fraction))) {
      return fraction === undefined ? digits : digits + '.' + fraction;
    }
  }
  return value.replace(',', '.');
}

export function validDecimal(value: string) {
  return /^(?:\d+\.?\d*|\.\d+)$/.test(value) && Number.isFinite(Number(value));
}

/** Optional percentage fields take a blank as their default, distinct from an explicit zero. */
export function validRate(value: unknown): value is string {
  return typeof value === 'string' && (value === '' || (validDecimal(value) && Number(value) <= 100));
}
