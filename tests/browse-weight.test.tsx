/**
 * The long lists send each row's styles once and their pictures as plain images, and the currencies page sends its
 * first entries without their trade links. Both were most of the page before.
 */
import { describe, expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import ItemTypePage from '@/app/items/type/[type]/page';
import { Currencies } from '@/app/reference/catalog';
import { PAGE_SIZE, currencyEntries } from '@/app/reference/directory-data';
import type { Entry } from '@/app/reference/directory';
import { DropFigureHeadings, DropFigures, DropLocations } from '@/components/mhct-cells';
import { getAllGameItems } from '@/lib/game-data';
import { formatQuantity } from '@/lib/reward-values';

describe('item type lists', () => {
  test('each row is a link, a plain lazy image, and a name, with no classes of its own', async () => {
    const count = getAllGameItems().filter((item) => item.classification === 'stat').length;
    const html = renderToStaticMarkup(await ItemTypePage({ params: Promise.resolve({ type: 'stat' }) }));
    const rows = html.match(
      /<li><a href="\/items\/[a-z0-9-]+"><img src="[^"]+" alt="" loading="lazy"\/><span>[^<]+<\/span><\/a><\/li>/g,
    );
    expect(rows).toHaveLength(count);
    // The styles the rows used to repeat are on the list.
    expect(html).toContain('[&amp;_a]:flex');
    expect(html).toContain('[&amp;_img]:size-5');
  });
});

describe('currencies', () => {
  const all = currencyEntries();
  const first: Entry[] = Currencies().props.entries;

  test('the page carries the first entries without their trade links', () => {
    expect(first).toHaveLength(PAGE_SIZE);
    expect(first.map((entry) => entry.name)).toEqual(all.slice(0, PAGE_SIZE).map((entry) => entry.name));
    expect(first.filter((entry) => entry.links)).toEqual([]);
    expect(JSON.stringify(first).length).toBeLessThan(JSON.stringify(all.slice(0, PAGE_SIZE)).length / 5);
  });

  test('each one still says how many trades it has and where the same list is', () => {
    for (const [index, entry] of first.entries()) {
      expect(entry.more).toBe(`What it buys (${all[index].links?.length})`);
      expect(entry.linksAt).toEqual({
        href: all[index].href + '#uses',
        name: `Trades for ${entry.name}`,
      });
    }
  });

  test('the full list, which the page loads when asked, has every link', () => {
    expect(all.length).toBeGreaterThan(PAGE_SIZE);
    expect(all.filter((entry) => !entry.links?.length)).toEqual([]);
  });
});

describe('drops tables', () => {
  const cells = (row: Parameters<typeof DropFigures>[0]['row'], locations: string[]) =>
    renderToStaticMarkup(
      <table>
        <thead>
          <tr>
            <DropFigureHeadings />
          </tr>
        </thead>
        <tbody>
          <tr>
            <DropLocations locations={locations} />
            <DropFigures row={row} />
          </tr>
        </tbody>
      </table>,
    );

  test('quantities read the same on every page', () => {
    expect(formatQuantity(0, 0)).toBe('');
    expect(formatQuantity(3, 3)).toBe('3');
    expect(formatQuantity(1, 3)).toBe('1–3');
    expect(formatQuantity(1000, 25000)).toBe('1,000–25,000');
  });

  test('a row ends with its quantity, drop rate, and sample', () => {
    const html = cells({ min: 1000, max: 5000, drop_likelihood: 12.5, catches: 1234 }, ['Meadow']);
    expect(html).toContain('>1,000–5,000</td>');
    expect(html).toContain('12.5%');
    expect(html.match(/1,234 catches/g)).toHaveLength(2);
    expect(html).toContain('href="/locations/meadow"');
    expect(html).not.toContain('<details');
    expect(html.match(/<th /g)).toHaveLength(3);
  });

  test('both locations stay visible when there are only two', () => {
    const html = cells({ min: 1, max: 1, drop_likelihood: 50, catches: 10 }, ['Meadow', 'Harbour']);
    expect(html).toContain('href="/locations/meadow"');
    expect(html).toContain('href="/locations/harbour"');
    expect(html).not.toContain('<details');
  });

  test('an unknown quantity is a dash, and other locations wait behind "+N more"', () => {
    const html = cells({ min: 0, max: 0, drop_likelihood: 1, catches: 1 }, ['Meadow', 'Twisted Garden', 'Harbour']);
    expect(html).toContain('>—</td>');
    expect(html).toContain('1 catch<');
    expect(html).toContain('+2 more');
    // MHCT's own name for part of the Living Garden links to that location.
    expect(html).toContain('href="/locations/living-garden"');
  });
});
