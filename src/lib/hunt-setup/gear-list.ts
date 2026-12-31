import { itemAbbreviations } from '../item-abbreviations';
import { compactSearchText as key, plainName } from '../normalize-search-text';
import type { OwnedItems } from './camp';
import type { Catalog } from '../catch-rate/data';

const kinds = ['weapons', 'bases', 'charms'] as const;
type Hit = { kind: keyof OwnedItems; type: string };
const indexes = new WeakMap<Catalog, { lookup: Map<string, Hit>; aliases: Map<string, Hit | null> }>();

/**
 * A count's thousands comma, which would otherwise split its entry in two: "Name x1,000" and "Name (1,000)" at the
 * end of an entry, and "1,000 x Name" at its start. A comma anywhere else separates two items, as it does in
 * "Steam AugerBot 3000,500 Pound Spiked Crusher". Each form captures what comes before the number, then the number.
 */
const COUNT_COMMAS =
  /(\s[x×]\s*)(\d{1,3}(?:,\d{3})+)(?=\s*(?:[\r\n\t,;]|$))|(\()(\d{1,3}(?:,\d{3})+)(?=\))|(^|[\r\n\t,;\s])(\d{1,3}(?:,\d{3})+)(?=\s*[x×])/gi;

/** The list preview updates as the hunter types. Index the catalog once per data load. */
function gearIndex(catalog: Catalog) {
  const cached = indexes.get(catalog);
  if (cached) return cached;
  const lookup = new Map<string, Hit>();
  const aliases = new Map<string, Hit | null>();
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
  const index = { lookup, aliases };
  indexes.set(catalog, index);
  return index;
}

/** Match complete names or game types. A partial name could add a weaker version of the same trap. */
export function parseGearList(raw: string, catalog: Catalog, existing: OwnedItems) {
  const { lookup, aliases } = gearIndex(catalog);
  const items: OwnedItems = {
    weapons: [...existing.weapons],
    bases: [...existing.bases],
    charms: [...existing.charms],
  };
  const added = [];
  const unknown = new Set<string>();
  const ambiguous = new Set<string>();
  const counted = raw.replaceAll(
    COUNT_COMMAS,
    (_, a?: string, n1?: string, b?: string, n2?: string, c?: string, n3?: string) =>
      (a ?? b ?? c ?? '') + (n1 ?? n2 ?? n3 ?? '').replaceAll(',', ''),
  );
  for (const part of counted.split(/[\r\n\t,;]+/)) {
    const text = plainName(part);
    if (!text || /^(?:weapons?|traps?|bases?|charms?):?$/i.test(text)) continue;
    const name = text
      // The same headings as above, on the line of their first item: "Weapons: Chrome MonstroBot".
      .replace(/^(?:weapons?|traps?|bases?|charms?):\s*/i, '')
      .replace(/^\d+\s*[x×]\s*/i, '')
      .replace(/\s+(?:[x×]\s*\d+|\(\d+\)|\d+\s*[x×])$/i, '');
    const id = key(name);
    const hit = (text !== name ? lookup.get(key(text)) : undefined) ?? lookup.get(id) ?? aliases.get(id);
    if (!hit) {
      (aliases.get(id) === null ? ambiguous : unknown).add(text);
    } else if (!items[hit.kind].includes(hit.type)) {
      items[hit.kind].push(hit.type);
      added.push(catalog[hit.kind].get(hit.type)!);
    }
  }
  return { items, added, unknown: [...unknown], ambiguous: [...ambiguous] };
}
