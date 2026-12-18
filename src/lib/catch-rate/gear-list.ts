import { itemAbbreviations } from '../item-abbreviations';
import { normalizeSearchText } from '../normalize-search-text';
import type { OwnedItems } from './camp';
import type { Catalog } from './data';

const kinds = ['weapons', 'bases', 'charms'] as const;
const key = (value: string) => normalizeSearchText(value).replaceAll(' ', '');

/** Match complete names or game types. A partial name could add a weaker version of the same trap. */
export function parseGearList(raw: string, catalog: Catalog, existing: OwnedItems) {
  const lookup = new Map<string, { kind: keyof OwnedItems; type: string } | null>();
  const aliases = new Map<string, { kind: keyof OwnedItems; type: string } | null>();
  for (const kind of kinds) {
    for (const { name, type } of catalog[kind].values()) {
      const hit = { kind, type };
      for (const id of [key(name), key(type)]) lookup.set(id, hit);
      // A nickname like UAC can refer to multiple charms. Never guess which one the hunter owns.
      for (const term of itemAbbreviations(type, name).terms) {
        const alias = key(term);
        if (alias) aliases.set(alias, aliases.has(alias) && aliases.get(alias)?.type !== type ? null : hit);
      }
    }
  }
  const items: OwnedItems = {
    weapons: [...existing.weapons],
    bases: [...existing.bases],
    charms: [...existing.charms],
  };
  const added = [];
  const unknown = new Set<string>();
  const ambiguous = new Set<string>();
  for (const part of raw.replaceAll(/(\d),(?=\d{3}\b)/g, '$1').split(/[\r\n\t,;]+/)) {
    const text = part.trim();
    if (!text || /^(?:weapons?|traps?|bases?|charms?):?$/i.test(text)) continue;
    const name = text
      .replace(/^(?:weapon|trap|base|charm):\s*/i, '')
      .replace(/^\d+\s*[x×]\s*/i, '')
      .replace(/\s+(?:[x×]\s*\d+|\(\d+\)|\d+\s*[x×])$/i, '');
    const hit = lookup.get(key(text)) ?? lookup.get(key(name)) ?? aliases.get(key(name));
    if (!hit) {
      (aliases.get(key(name)) === null ? ambiguous : unknown).add(text);
    } else if (!items[hit.kind].includes(hit.type)) {
      items[hit.kind].push(hit.type);
      added.push(catalog[hit.kind].get(hit.type)!);
    }
  }
  return { items, added, unknown: [...unknown], ambiguous: [...ambiguous] };
}
