import { wholeNumber } from '@/lib/parse-whole-number';
import { ESSENCES } from './calc';

// Keep the total exact even when crafting every tier in a full inventory.
export const MAX_DIGITS = 15;

export function parseAmounts(saved: unknown): string[] | undefined {
  if (!Array.isArray(saved) || saved.length !== ESSENCES.length) return undefined;
  return saved.every((amount) => typeof amount === 'string' && amount.length <= MAX_DIGITS && /^\d*$/.test(amount))
    ? saved
    : undefined;
}

/** Read complete quantities, so a decimal or a negative count can't turn into its last few digits. */
export function pastedAmounts(text: string) {
  const amounts = ESSENCES.map((name) => {
    const pattern = new RegExp(String.raw`(?:^|\s)((?:\S*\d[.,]?[ \u00a0\u202f]){0,5}\S+)\s+${name} Essences?\b`, 'gi');
    let amount: string | undefined;
    // A copied list can repeat a row. Never silently choose between conflicting amounts.
    for (const match of text.matchAll(pattern)) {
      const digits = wholeNumber(match[1]);
      if (!digits || digits.length > MAX_DIGITS || (amount !== undefined && Number(digits) !== Number(amount))) {
        return null;
      }
      amount = digits;
    }
    return amount;
  });
  // A plain number is for the focused field. Reject a malformed list as a whole.
  if (amounts.every((value) => value === undefined)) return;
  if (amounts.some((value) => value === null)) return null;
  return amounts;
}
