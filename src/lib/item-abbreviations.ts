import { compactSearchText } from './normalize-search-text';
import abbreviations from '@/data/generated/item-abbreviations.json';

/**
 * What hunters call items for short ("SSDB", "CT2", "chillbot"). Ported from MH Improved's Enhanced Search
 * (src/modules/enhanced-search/search-terms.js). Its item-abbreviations.json is synced into the API, and
 * update-data fetches it from /item-abbreviations each week.
 *
 * An item listed in the file has its listed terms; any other item gets the initials of its name, which is how
 * most abbreviations are made ("Signature Series Denture Base" is SSDB).
 */
const LISTED: Record<string, string[]> = abbreviations;

/** Items whose initials would be noise rather than something anyone types. */
const EXCLUDED = /airship|theme scrap|journal theme|blueprint/i;

/** Two letters match far too much: every "X Cheese" would be "XC". */
const MIN_ACRONYM_LENGTH = 3;

export interface ItemAbbreviations {
  terms: string[];
  /** Whether the terms are listed by hand, rather than the initials of the name. */
  listed: boolean;
}

function initials(name: string): string | null {
  // Asides in brackets aren't abbreviated: "Satchel of Gold (10,000 gold)" isn't SOG(G.
  const words = name
    .replaceAll(/\(.*?\)/g, ' ')
    .split(' ')
    .filter(Boolean);
  const acronym = words
    .map((word) => word.charAt(0))
    .join('')
    .toLowerCase();
  return acronym.length >= MIN_ACRONYM_LENGTH ? acronym : null;
}

export function itemAbbreviations(type: string, name: string): ItemAbbreviations {
  if (Object.hasOwn(LISTED, type)) return { terms: LISTED[type], listed: true };
  if (!name || EXCLUDED.test(name)) return { terms: [], listed: false };

  // "Rift 2025 Charm" is R2025, not R2C.
  const riftYear = /^Rift (20\d{2}) Charm$/.exec(name);
  if (riftYear) return { terms: [`r${riftYear[1]}`], listed: false };

  const acronym = initials(name);
  return { terms: acronym ? [acronym] : [], listed: false };
}

/** Exact aliases only. Partial initials swamp short searches with unrelated items. */
export function itemAliases(type: string, name: string): string[] {
  const { terms, listed } = itemAbbreviations(type, name);
  if (!listed && !type.endsWith('_weapon') && !type.endsWith('_base')) return [];
  return terms
    .filter((term) => term !== 'charm')
    .map(compactSearchText)
    .filter(Boolean);
}
