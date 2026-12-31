import { describe, expect, test } from 'bun:test';

import raw from '@/data/generated/catch-rate.json';
import type { RawCatchRateData } from '@/lib/catch-rate/data';
import { inlineParts, mechanicsMarkdown, mechanicsSections, type Block } from '@/lib/mechanics';
import { mechanicsMarkdown as pageMarkdown } from '@/lib/mechanics-markdown';

const sections = mechanicsSections(raw as unknown as RawCatchRateData);
const markdown = mechanicsMarkdown(sections);
const section = (title: string) => sections.find((entry) => entry.title === title)!;
const text = (title: string) =>
  section(title)
    .blocks.map((block: Block) => ('text' in block ? block.text : ''))
    .join('\n');

describe('hunting mechanics', () => {
  test('works the power example through the engine', () => {
    const table = section('How total power is built').blocks.find((block) => block.kind === 'table');
    expect(table?.kind === 'table' && table.rows.at(-1)).toEqual(['Total', '3,650', '30%', '4']);
    expect(text('How total power is built')).toContain('3,650 × 1.30 = 4,745 power');
  });

  test('adds the Rift set bonus, doubled by the Riftstalker Codex', () => {
    const rift = text('The Rift set bonus');
    expect(rift).toContain('2,800 × 1.47 = 4,116 power and 18 luck');
    expect(rift).toContain('4,676 power and 23 luck');
    expect(text('Luck')).toContain('With the Lucky Golden Shield and the Chrome Aura it has 30.');
  });

  test('applies the catch formula and minluck', () => {
    expect(text('Catch rate')).toContain('(4,745 + 32) ÷ (4,745 + 1,900) = 71.9%');
    expect(text('Minluck')).toContain('⌈⌈√(M ÷ 2)⌉ ÷ min(E, 1.4)⌉');
    expect(text('Minluck')).toContain('its minluck is 31');
  });

  test('lists sample mice, Glazy among them, with their minlucks', () => {
    const table = section('Mouse power and power types').blocks.find((block) => block.kind === 'table');
    if (table?.kind !== 'table') throw new Error('no table');
    expect(table.rows[0]).toEqual(['[Glazy](/mice/glazed)', '2', 'All types', '100%', '1']);
    expect(table.rows.find((row) => row[0].includes('Abominable Snow'))?.slice(2)).toEqual([
      'All but Rift',
      '100%',
      '31',
    ]);
  });

  test('the attraction table follows the base rates', () => {
    expect(markdown).toContain('| [Gouda](/items/gouda-cheese) | 90% | 92% |');
    expect(markdown).toContain('| [SUPER\\|brie+](/items/super-brie-cheese) | 100% | 100% |');
  });

  test('names auras with the word once', () => {
    expect(markdown).toContain('| Millenniaura | +10 | +30% | Anywhere |');
    expect(markdown).toContain('| Chrome Aura | +5 |');
    expect(markdown).toContain('With an Arcane trap');
  });

  test('the Markdown has every section and no middle dots', () => {
    for (const { title } of sections) expect(markdown).toContain('## ' + title);
    expect(markdown).not.toContain('·');
    expect(markdown).toContain('```text\nCatch rate = (E × P + 2 × ⌊min(E, 1.4) × L⌋²) ÷ (E × P + M)\n```');
    expect(pageMarkdown()).toBe(markdown);
  });
});

describe('inlineParts', () => {
  test('splits Markdown links out of text', () => {
    expect(inlineParts('See [Glazy](/mice/glazed) and [MHCT](https://www.mhct.win).')).toEqual([
      'See ',
      { text: 'Glazy', href: '/mice/glazed' },
      ' and ',
      { text: 'MHCT', href: 'https://www.mhct.win' },
      '.',
    ]);
    expect(inlineParts('No links')).toEqual(['No links']);
  });
});
