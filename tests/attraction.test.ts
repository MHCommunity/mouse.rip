import { describe, expect, test } from 'bun:test';

import { attractionEvidence, attractionNote, bestAttractionRow, withoutIrrelevantCharms } from '@/lib/attraction';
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
      { ...row(null, 700, 400), inferredFromCharm: true },
    ]);
  });

  test('prefers a direct no-charm sample for the suggested hunt, but keeps inferred rates as a fallback', () => {
    const direct = row(null, 530, 210476);
    const charmOnly = row('Rainbow Charm', 556, 144, 'Gouda Cheese');
    const rows = withoutIrrelevantCharms([charmOnly, direct]);
    expect(rows[0].rate).toBe(556);
    expect(bestAttractionRow(rows)).toEqual(direct);
    expect(bestAttractionRow(withoutIrrelevantCharms([charmOnly]))?.rate).toBe(556);
    expect(bestAttractionRow(withoutIrrelevantCharms([charmOnly, row(null, 900, 5)]))?.rate).toBe(556);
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
      { ...row(null, 600, 500, 'Gouda Cheese'), inferredFromCharm: true },
    ]);
  });
});

test('quick answers flag uncertain rates without repeating sample counts or credits', () => {
  expect(attractionNote(178823)).toBeNull();
  expect(attractionNote(100)).toBeNull();
  expect(attractionNote(99)).toBe('Small sample');
  expect(attractionNote(null)).toBe('Sample size unknown');
  expect(attractionNote(0)).toBe('Sample size unknown');
  expect(attractionNote(500, true)).toBe('Inferred from charm hunts');
  expect(attractionNote(15, true)).toBe('Small sample · Inferred from charm hunts');
});

test('a source without a count is unknown, distinct from a measured small sample', () => {
  expect(attractionEvidence({ total_hunts: 0, source: 'mh-tools' })).toBe('Sample size unknown (MH-Tools)');
  expect(attractionEvidence({ total_hunts: 15, source: 'mhct', inferredFromCharm: true })).toMatch(
    /15 attractions.*small sample.*MHCT.*inferred/,
  );
  expect(attractionEvidence({ total_hunts: 6249, source: 'mh-tools' })).toBe('6,249 attractions (MH-Tools)');
});
