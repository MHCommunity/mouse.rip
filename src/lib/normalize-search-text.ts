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
