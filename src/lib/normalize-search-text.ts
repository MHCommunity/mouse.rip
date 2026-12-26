/** Treat punctuation and accents as word separators so game typography remains searchable. */
export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/** Match game names even when a hunter leaves out separators, as in "superbrie". */
export function compactSearchText(value: string): string {
  return normalizeSearchText(value).replaceAll(' ', '');
}

/**
 * A search as the words typed, each without its punctuation: "S.U.P.E.R. scum" is ["super", "scum"]. Empty when
 * nothing typed can be searched for.
 */
export function searchWords(query: string): string[] {
  return query.split(/\s+/).map(compactSearchText).filter(Boolean);
}

/**
 * Several pieces of text as one text to search, each compacted by itself and kept apart by a space, so a word can't
 * match across two of them.
 */
export function compactSearchParts(parts: (string | number | null | undefined)[]): string {
  return parts
    .map((part) => compactSearchText(String(part ?? '')))
    .filter(Boolean)
    .join(' ');
}

/**
 * Whether a name has every word of a search, in any order. `compactText` is the name after compactSearchText, so
 * "kings arms" finds King's Arms and "ss huntington" finds S.S. Huntington IV.
 */
export function hasSearchWords(compactText: string, words: string[]): boolean {
  return words.every((word) => compactText.includes(word));
}

/** A pasted name without the bullet or number a list puts in front of it: "- Glazy", "2. Glazy", "3) Glazy". */
export function plainName(part: string): string {
  return part.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim();
}
