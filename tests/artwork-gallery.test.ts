import { expect, test } from 'bun:test';
import { readdirSync } from 'node:fs';

import archive from '@/data/archived-artwork.json';
import { artworkGallery, getAllMice, getAllGameItems, mousePortraits } from '@/lib/game-data';

test('all archive images belong to a real mouse or item and have a local copy', () => {
  const files = [];
  for (const kind of ['mice', 'items'] as const) {
    const catalog = kind === 'mice' ? getAllMice() : getAllGameItems();
    for (const [id, rows] of Object.entries(archive[kind])) {
      expect(catalog.some((entry) => entry.id === Number(id))).toBe(true);
      const gallery = artworkGallery(kind, Number(id));
      for (const row of rows) {
        files.push(row.file);
        expect(gallery?.pictures.some(({ src }) => src === '/images/archive/' + row.file)).toBe(true);
      }
    }
  }
  expect(files.sort()).toEqual(
    readdirSync('public/images/archive')
      .filter((file) => !file.startsWith('.'))
      .sort(),
  );
});

test('archive-only costumes stay separate from game portraits and carry any uncertainty', () => {
  const white = artworkGallery('mice', 217);
  expect(white?.pictures).toHaveLength(5);
  expect(white?.pictures.find(({ label }) => label.includes('party hat'))?.note).toContain('unconfirmed');
  expect(mousePortraits(217)).toHaveLength(4);
  expect(artworkGallery('items', 217)).toBeUndefined();
  expect(artworkGallery('items', 191)?.pictures[0].note).toContain('unconfirmed');
});

test('Stuck Snowball shows all three current sizes in catch order', () => {
  const sizes = artworkGallery('mice', 682);
  expect(sizes?.title).toBe('Size by catch count');
  expect(sizes?.pictures.map(({ label }) => label)).toEqual(['1–30 catches', '31–50 catches', '51 or more catches']);
});
