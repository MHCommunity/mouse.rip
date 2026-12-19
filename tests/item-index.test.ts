import { describe, expect, test } from 'bun:test';
import { getAllGameItems, getGameItemBySlug } from '@/lib/game-data';
import { itemPageIndexable } from '@/lib/item-index';

describe('itemPageIndexable', () => {
  test('keeps items with stats, drops or a source in the index', () => {
    for (const slug of ['super-brie-cheese', 'scrap-metal-craft-item', 'ancient-relic-collectible']) {
      expect(itemPageIndexable(getGameItemBySlug(slug)!)).toBe(true);
    }
  });

  test('leaves out an item with nothing on its page but a short description', () => {
    expect(itemPageIndexable(getGameItemBySlug('dumplings-collectible')!)).toBe(false);
  });

  test('leaves out only a small share of items', () => {
    const items = getAllGameItems();
    const left = items.filter((item) => !itemPageIndexable(item)).length;
    expect(left).toBeLessThan(items.length * 0.1);
  });
});
