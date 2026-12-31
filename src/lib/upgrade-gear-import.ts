/**
 * Owned gear from what a hunter can copy out of MouseHunt Improved, for Best Setup and the upgrade planner.
 *
 * Three things can be pasted: MouseHunt Improved's Inventory export (Kingdom menu, Export Data, as JSON or CSV), the
 * Best Setup link its "Compare my gear" button opens, or a plain list of names. The first two list everything the
 * hunter owns; a list adds to what's there.
 */

import { ownedFromParams } from './catch-rate/best-setup-link';
import type { OwnedItems } from './catch-rate/camp';
import type { Catalog, Item } from './catch-rate/data';
import { parseGearList } from './catch-rate/gear-list';

/** The longest paste either tool reads. A veteran's whole inventory export is a few hundred kilobytes. */
export const MAX_GEAR_TEXT = 2_000_000;

/** The export's classification for each list a hunter owns. */
const CLASSIFICATIONS: Record<string, keyof OwnedItems> = { weapon: 'weapons', base: 'bases', trinket: 'charms' };

interface ExportedItem {
  type: string;
  name: string;
  classification: string;
  quantity: number;
}

const empty = (): OwnedItems => ({ weapons: [], bases: [], charms: [] });

/** One item as the export writes it, or undefined for anything else. */
function exportedItem(value: unknown): ExportedItem | undefined {
  if (!value || typeof value !== 'object') return;
  const { type, name, classification, quantity } = value as Record<string, unknown>;
  if (typeof type !== 'string' || !type || typeof classification !== 'string') return;
  return {
    type,
    name: typeof name === 'string' && name ? name : type,
    classification,
    quantity: Number(quantity) || 0,
  };
}

/** The rows of a CSV file, with quoted cells (which can hold commas, quotes, and line breaks) unquoted. */
export function csvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') {
      row.push(cell);
      cell = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += char;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function itemsFromCsv(text: string): ExportedItem[] | undefined {
  const [header, ...rows] = csvRows(text);
  const column = (name: string) => header?.findIndex((cell) => cell.trim().toLowerCase() === name) ?? -1;
  const type = column('item type');
  const classification = column('classification');
  const quantity = column('quantity');
  if (type < 0 || classification < 0 || quantity < 0) return;
  const name = column('item name');
  return rows.flatMap((row) => {
    const item = exportedItem({
      type: row[type]?.trim(),
      // The export puts a quote mark before a cell that starts like a formula; no item name does.
      name: name >= 0 ? row[name]?.trim() : undefined,
      classification: row[classification]?.trim(),
      quantity: row[quantity]?.trim().replaceAll(',', ''),
    });
    return item ? [item] : [];
  });
}

function itemsFromJson(text: string): ExportedItem[] | undefined {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return;
  }
  // { type: 'inventory', data: [{ category, items: [...] }] }, or the list of categories, or a flat list of items.
  const data = value && typeof value === 'object' && 'data' in value ? (value as { data: unknown }).data : value;
  if (!Array.isArray(data)) return;
  if (value && typeof value === 'object' && 'type' in value && (value as { type: unknown }).type !== 'inventory')
    return;
  return data.flatMap((entry: unknown) => {
    const group = entry && typeof entry === 'object' ? (entry as { items?: unknown }).items : undefined;
    return (Array.isArray(group) ? group : [entry]).flatMap((item) => exportedItem(item) ?? []);
  });
}

/**
 * The weapons, bases, and charms in a MouseHunt Improved Inventory export, with the names it gives them, or null
 * when the text isn't one. Only items the hunter still has count: the export also lists gear with none left.
 */
export function parseInventoryExport(raw: string): { items: OwnedItems; names: Map<string, string> } | null {
  if (!raw || raw.length > MAX_GEAR_TEXT) return null;
  // Excel and the export itself start the file with a byte order mark.
  const text = raw.replace(/^\uFEFF/, '').trim();
  const rows = text.startsWith('{') || text.startsWith('[') ? itemsFromJson(text) : itemsFromCsv(text);
  if (!rows) return null;
  const items = empty();
  const names = new Map<string, string>();
  let gear = 0;
  for (const row of rows) {
    const kind = CLASSIFICATIONS[row.classification];
    if (!kind) continue;
    gear++;
    if (row.quantity <= 0 || items[kind].includes(row.type)) continue;
    items[kind].push(row.type);
    names.set(row.type, row.name);
  }
  // A file of cheese and crafting items only has no gear to read, which is a different message from "not an export".
  return gear || rows.length ? { items, names } : null;
}

/** The items in a pasted Best Setup link, as MouseHunt Improved's "Compare my gear" button opens it. */
export function parseGearLink(raw: string): OwnedItems | null {
  const text = raw.trim();
  if (!/^https?:\/\//i.test(text) || /\s/.test(text)) return null;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  return ownedFromParams(new URLSearchParams(url.hash.slice(1))) ?? ownedFromParams(url.searchParams);
}

export interface GearImport {
  /** The hunter's list with the import applied. */
  items: OwnedItems;
  /** Gear new to the list, as the game data names it. */
  added: Item[];
  /** What couldn't be matched: names from a list, or gear newer than the game data here. */
  unknown: string[];
  /** Nicknames that match more than one item. */
  ambiguous: string[];
  /** Where the gear came from. An export or a link lists everything owned, so it can replace the list. */
  source: 'inventory' | 'link' | 'list';
  /** Everything the export or link lists, for replacing the hunter's list instead of adding to it. */
  complete?: OwnedItems;
}

const KINDS = ['weapons', 'bases', 'charms'] as const;

/** Add a complete list to the hunter's, keeping what's there, and say which items the game data doesn't have. */
function mergeComplete(
  complete: OwnedItems,
  catalog: Catalog,
  existing: OwnedItems,
  names: Map<string, string> | undefined,
  source: GearImport['source'],
): GearImport {
  const items = { weapons: [...existing.weapons], bases: [...existing.bases], charms: [...existing.charms] };
  const added: Item[] = [];
  const unknown: string[] = [];
  const known = empty();
  for (const kind of KINDS) {
    for (const type of complete[kind]) {
      const item = catalog[kind].get(type);
      if (!item) {
        unknown.push(names?.get(type) ?? type);
        continue;
      }
      known[kind].push(type);
      if (items[kind].includes(type)) continue;
      items[kind].push(type);
      added.push(item);
    }
  }
  return { items, added, unknown, ambiguous: [], source, complete: known };
}

/**
 * Whatever a hunter pasted, as gear for their list: an Inventory export, a Best Setup link, or names separated by
 * commas or line breaks.
 */
export function readGearText(raw: string, catalog: Catalog, existing: OwnedItems): GearImport {
  const exported = parseInventoryExport(raw);
  if (exported) return mergeComplete(exported.items, catalog, existing, exported.names, 'inventory');
  const linked = parseGearLink(raw);
  if (linked) return mergeComplete(linked, catalog, existing, undefined, 'link');
  return { ...parseGearList(raw, catalog, existing), source: 'list' };
}
