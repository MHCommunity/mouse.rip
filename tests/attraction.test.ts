import { describe, expect, test } from 'bun:test';

import { withoutIrrelevantCharms } from '@/lib/attraction';
import type { AttractionRow } from '@/types';

const row = (
  charm: string | null,
  rate: number,
  total_hunts: number | null = 500,
  cheese = 'Brie Cheese',
): AttractionRow => ({
  location: 'Meadow',
  stage: null,
  cheese,
  charm,
  rate,
  total_hunts,
});

describe('withoutIrrelevantCharms', () => {
  test('drops charm rows that make no difference when there is a no-charm row', () => {
    expect(withoutIrrelevantCharms([row('Rainbow Charm', 900), row(null, 800), row('Luck Charm', 700)])).toEqual([
      row(null, 800),
    ]);
  });

  test('keeps the best-sampled charm row, without its charm, when there is no no-charm row', () => {
    expect(withoutIrrelevantCharms([row('Rainbow Charm', 900, 120), row('Gilded Charm', 700, 400)])).toEqual([
      row(null, 700, 400),
    ]);
  });

  test('keeps a charm that attracts the mouse more often', () => {
    const scout = row('Warpath Scout Charm', 3000);
    expect(withoutIrrelevantCharms([scout, row(null, 1000)])).toEqual([scout, row(null, 1000)]);
  });

  test('drops a charm that attracts other mice, not this one', () => {
    expect(withoutIrrelevantCharms([row(null, 1000), row('Warpath Scout Charm', 900)])).toEqual([row(null, 1000)]);
  });

  test('keeps setups with different cheese apart', () => {
    expect(withoutIrrelevantCharms([row(null, 800), row('Luck Charm', 600, 500, 'Gouda Cheese')])).toEqual([
      row(null, 800),
      row(null, 600, 500, 'Gouda Cheese'),
    ]);
  });
});
