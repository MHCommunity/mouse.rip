import type { Mouse } from '@/types';
import { formatCount } from '@/utils';
import { itemSlug, mouseSlug } from '../game-data';
import type { GuideMention } from '../guide-mentions';
import { itemDisplayName } from '../item-classifications';
import type { UnlockPart } from '../recipe-unlocks';
import { origin } from './http';

export const api = 'https://api.mouse.rip';
export const sample =
  'Some game data comes from [MH-Tools](https://tsitu.github.io/MH-Tools/). [MHCT](https://mhct.win/) samples reflect recorded hunts. Event access can change. Treat missing records as unknown.';
export const listFormat = new Intl.ListFormat('en');

export const list = (rows: string[]) => rows.map((row) => '- ' + row).join('\n');
export const section = (title: string, rows: string[]) => (rows.length ? '## ' + title + '\n\n' + list(rows) : '');
export const join = (...parts: (string | undefined | false | null | 0)[]) => parts.filter(Boolean).join('\n\n');
export const link = (title: string, path?: string | null) => (path ? '[' + title + '](' + path + ')' : title);
export const mouseLink = (mouse: Pick<Mouse, 'name' | 'type'>) => link(mouse.name, '/mice/' + mouseSlug(mouse.type));
export const itemLink = (item: { name: string; type: string }) =>
  link(itemDisplayName(item), '/items/' + itemSlug(item.type));

/** A pipe inside a cell, as in SUPER|brie+, would end the cell. */
const cell = (value: string | number | undefined | null) =>
  String(value ?? '')
    .replaceAll('|', '\\|')
    .replaceAll('\n', ' ');
export function table(headers: string[], rows: (string | number | undefined | null)[][]) {
  if (!rows.length) return '';
  return [
    '| ' + headers.map(cell).join(' | ') + ' |',
    '| ' + headers.map(() => '---').join(' | ') + ' |',
    ...rows.map((row) => '| ' + row.map(cell).join(' | ') + ' |'),
  ].join('\n');
}

/** Outbound references, the same set the HTML page lists under More references. */
export function references(refs: [string, string | undefined | false][]) {
  const rows = refs.filter((ref): ref is [string, string] => Boolean(ref[1]));
  return rows.length ? '## More references\n\n' + list(rows.map(([name, href]) => link(name, href))) : '';
}

/** A recipe's unlock sentence, with its mice and items linked. */
export const unlockText = (parts: UnlockPart[]) =>
  parts.map((part) => (typeof part === 'string' ? part : link(part.text, part.href))).join('');

/**
 * The on-site guides that link to a page, with the sections that do, as the HTML page lists them. Section links
 * point at the HTML guide, where the heading anchors are.
 */
export function guideMentionsSection(mentions: GuideMention[], sectionLimit = Infinity) {
  return section(
    'Mentioned in guides',
    mentions.map(({ guide, sections }) => {
      const shown = sections
        .slice(0, sectionLimit)
        .map((entry) => link(entry.title, origin + guide.href + '#' + entry.id));
      if (sections.length > shown.length)
        shown.push('and ' + formatCount(sections.length - shown.length, 'more section'));
      return link(guide.name, guide.href) + (shown.length ? ' (' + shown.join(', ') + ')' : '');
    }),
  );
}
