import { describe, expect, test } from 'bun:test';

import { GUIDE_BODIES } from '@/lib/guide-mentions';
import { getMouseBySlug } from '@/lib/game-data';
import { minluckFor, POWER_TYPES } from '@/lib/power-types';

/** The area guides whose mouse tables were generated from the site's data (scripts/area-guide-*.ts). */
const AREA_GUIDES = ['floating-islands', 'furoma-rift', 'queso-canyon', 'sunken-city'];

const MOUSE_LINK = /\[[^\]]+\]\(\/mice\/([a-z0-9-]+)\)/;

/** Every minluck a mouse has, across the power types that work on it. */
function minlucks(slug: string): number[] {
  const mouse = getMouseBySlug(slug);
  if (!mouse) return [];
  return POWER_TYPES.flatMap((type) => minluckFor(mouse.minlucks, type) ?? []);
}

/** Minlucks a guide quotes: "Mouse (75)" after a mouse link, and the Minluck column of tables led by a mouse. */
function quotedMinlucks(body: string): { slug: string; value: number }[] {
  const quoted: { slug: string; value: number }[] = [];
  for (const match of body.matchAll(/\[[^\]]+\]\(\/mice\/([a-z0-9-]+)\) \((\d+)\)/g)) {
    quoted.push({ slug: match[1], value: Number(match[2]) });
  }

  let column = -1;
  for (const line of body.split('\n')) {
    if (!line.startsWith('|')) {
      column = -1;
      continue;
    }
    const cells = line
      .split(/(?<!\\)\|/)
      .slice(1, -1)
      .map((cell) => cell.trim());
    const header = cells.indexOf('Minluck');
    if (header !== -1) {
      column = header;
      continue;
    }
    const mouse = cells[0]?.match(MOUSE_LINK);
    const value = cells[column]?.match(/^\d+$/);
    if (column !== -1 && mouse && value) quoted.push({ slug: mouse[1], value: Number(value[0]) });
  }
  return quoted;
}

describe('quotedMinlucks', () => {
  test('reads inline and table minlucks', () => {
    const body = [
      'The [Glazy](/mice/glazed) (1) is easy.',
      '',
      '| Mouse | Cheese | Power type | Minluck |',
      '| --- | --- | --- | --- |',
      '| [Glazy](/mice/glazed) | SUPER\\|brie+ | Any | 1 |',
      '',
      '| Mouse | Minluck |',
      '| --- | --- |',
      '| Not a link | 5 |',
    ].join('\n');
    expect(quotedMinlucks(body)).toEqual([
      { slug: 'glazed', value: 1 },
      { slug: 'glazed', value: 1 },
    ]);
  });
});

describe('the area guides', () => {
  for (const slug of AREA_GUIDES) {
    test(`${slug} quotes minlucks that match the site's data`, () => {
      const body = GUIDE_BODIES[slug];
      expect(body).toBeString();
      const quoted = quotedMinlucks(body);
      expect(quoted.length).toBeGreaterThan(5);
      const wrong = quoted.filter(({ slug: mouse, value }) => !minlucks(mouse).includes(value));
      expect(wrong).toEqual([]);
    });
  }
});
