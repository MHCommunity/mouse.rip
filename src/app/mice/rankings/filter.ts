import { compactSearchText, hasSearchWords, searchWords } from '@/lib/normalize-search-text';

/** The group a link asks for, or all groups when no mouse is in a group of that name. */
export function knownGroup(mice: { group: string }[], group: string | null | undefined): string {
  return group && mice.some((mouse) => mouse.group === group) ? group : '';
}

/**
 * The ranked rows in a group whose mouse has every word of the search in its name. Names are compared without
 * punctuation, as the mice list does, so "fulmina" finds Ful'Mina the Mountain Queen.
 */
export function filterRanked<Row extends { mouse: { name: string; group: string } }>(
  rows: Row[],
  group: string,
  query: string,
): Row[] {
  const words = searchWords(query);
  return rows.filter(
    ({ mouse }) =>
      (!group || mouse.group === group) && (!words.length || hasSearchWords(compactSearchText(mouse.name), words)),
  );
}
