import { describe, expect, test } from 'bun:test';

import { ZONES } from '@/app/sunken-city-calculator/calc';
import { fieryWarpathMarkdown, sunkenCityMarkdown } from '@/lib/warpath-sunken-markdown';

describe('Fiery Warpath Markdown', () => {
  test('lists the waves, charms, and streak values', () => {
    const md = fieryWarpathMarkdown();
    expect(md).toContain('Wave 1');
    expect(md).toContain('Super Warpath Archer Charm');
    expect(md).toContain('| 9 | 21 |');
    expect(md).not.toContain('·');
  });
});

describe('Sunken City Markdown', () => {
  test('lists the rules and every zone', () => {
    const md = sunkenCityMarkdown();
    for (const zone of ZONES) expect(md).toContain(zone.stage);
    expect(md).toContain('500 m');
    expect(md).not.toContain('·');
  });
});
