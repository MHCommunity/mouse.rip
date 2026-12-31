import { describe, expect, test } from 'bun:test';

import { itemJsonLd, itemSeo, mouseJsonLd, mouseSeo } from '@/lib/entity-seo';
import { itemDisplayName } from '@/lib/item-classifications';
import {
  getAllGameItems,
  getAllMice,
  getConvertibleContents,
  getItemDrops,
  getMouseAttraction,
  itemSlug,
  mouseSlug,
} from '@/lib/game-data';

const BROKEN = /\b(undefined|null|NaN|Infinity)\b|\[object Object\]/;

describe('mouse pages', () => {
  const mice = getAllMice();

  test('every title and description reads cleanly and fits a search result', () => {
    const problems: string[] = [];
    for (const mouse of mice) {
      const { title, description } = mouseSeo(mouse, getMouseAttraction(mouse.id));
      if (!description || description.length > 160) problems.push(`${mouse.name}: ${description.length} chars`);
      if (BROKEN.test(title) || BROKEN.test(description)) problems.push(`${mouse.name}: ${description}`);
      if (/<[^>]+>/.test(description)) problems.push(`${mouse.name}: HTML in description`);
    }
    expect(problems.slice(0, 10)).toEqual([]);
  });

  test('leads with where to catch it, when there is attraction data', () => {
    const glazy = mice.find((m) => m.type === 'glazed');
    expect(glazy).toBeDefined();
    if (!glazy) return;
    const { description } = mouseSeo(glazy, getMouseAttraction(glazy.id));
    expect(description).toMatch(/^.+ accounts for \d+\.\d+% of attractions in .+ with .+\./);
  });

  test('encounter gates precede minluck in snippets and survive in structured data', () => {
    const mouse = mice.find((m) => m.type === 'rift_acolyte')!;
    const model = mouseJsonLd(mouse, getMouseAttraction(mouse.id), mouseSlug(mouse.type));
    expect(model.description).toMatch(/Absolute Acolyte.*sand/);
    expect(model.additionalProperty).toContainEqual(
      expect.objectContaining({ name: 'Encounter requirement', value: expect.stringContaining('sand') }),
    );
  });

  test('a long description is cut at a word, with an ellipsis', () => {
    const mouse = { ...mice[0], description: 'word '.repeat(80), points: 0, gold: 0, minlucks: {} };
    const { description } = mouseSeo(mouse, []);
    expect(description.length).toBeLessThanOrEqual(159);
    expect(description.endsWith('word…')).toBe(true);
  });

  test("structured data names the page's own URL and image", () => {
    const mouse = mice[0];
    const slug = mouseSlug(mouse.type);
    const data = mouseJsonLd(mouse, getMouseAttraction(mouse.id), slug);
    expect(data.url).toBe(`https://mouse.rip/mice/${slug}`);
    expect(data.image).toContain(`/${slug}.png`);
    expect(JSON.stringify(data)).not.toMatch(BROKEN);
  });
});

describe('item pages', () => {
  test('a combined drop rate never reads as a rate for the first location', () => {
    const brie = getAllGameItems().find((item) => item.type === 'brie_cheese')!;
    const combined = getItemDrops(brie.id).find((row) => row.mouse_slug === 'burglar')!;
    expect(combined.pooled).toBe(true);
    const context = { contents: [], drops: [{ ...combined, locations: ['Meadow'] }] };
    const data = itemJsonLd(brie, context, 'brie-cheese');
    expect(data.description).toContain('across locations');
    expect(data.additionalProperty).toContainEqual(
      expect.objectContaining({ name: 'Best drop rate', value: expect.stringContaining('across locations') }),
    );
  });

  test('identically named items have distinct search results', () => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const item of getAllGameItems()) {
      const { title, description } = itemSeo(item, {
        contents: getConvertibleContents(item.id),
        drops: getItemDrops(item.id),
      });
      titles.add(title);
      descriptions.add(description);
    }
    expect(titles.size).toBe(getAllGameItems().length);
    expect(descriptions.size).toBe(getAllGameItems().length);
  });

  test('every title and description reads cleanly and fits a search result', () => {
    const problems: string[] = [];
    for (const item of getAllGameItems()) {
      const context = { contents: getConvertibleContents(item.id), drops: getItemDrops(item.id) };
      const { title, description } = itemSeo(item, context);
      if (!description || description.length > 160) problems.push(`${item.name}: ${description.length} chars`);
      if (BROKEN.test(title) || BROKEN.test(description)) problems.push(`${item.name}: ${title} / ${description}`);
      if (/<[^>]+>/.test(description)) problems.push(`${item.name}: HTML in description`);
      const data = itemJsonLd(item, context, itemSlug(item.type));
      // Leave out the item's own name and slug: "Null Gauntlet" is a real item.
      const rest = JSON.stringify(data).replaceAll(item.name, '').replaceAll(itemSlug(item.type), '');
      if (BROKEN.test(rest)) problems.push(`${item.name}: structured data`);
    }
    expect(problems.slice(0, 10)).toEqual([]);
  });

  test('titles add their detail in sentence case', () => {
    const glazy = getAllMice().find((mouse) => mouse.type === 'glazed');
    expect(glazy && mouseSeo(glazy, getMouseAttraction(glazy.id)).title).toBe(
      'Glazy Mouse: minluck and attraction rates',
    );
    const shouting = /: (?!MouseHunt )\S*[A-Z]/;
    const loud = getAllGameItems()
      .map((item) => ({
        name: itemDisplayName(item),
        title: itemSeo(item, { contents: getConvertibleContents(item.id), drops: getItemDrops(item.id) }).title,
      }))
      .filter(({ name, title }) => shouting.test(title.slice(name.length)))
      .map(({ title }) => title);
    expect(loud.slice(0, 10)).toEqual([]);
  });
});
