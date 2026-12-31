/**
 * The crown planner's form and results, rendered with the example catches and gear, and its saved entries.
 */
import { describe, expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { EMPTY, EXAMPLE_CATCHES, EXAMPLE_GEAR, MAX_WEAPONS, Planner, parseEntries } from '@/app/crown-planner/planner';
import raw from '@/data/generated/catch-rate.json';
import { buildCatalog, type RawCatchRateData } from '@/lib/catch-rate/data';
import { crownPlannerMarkdown } from '@/lib/crown-planner-markdown';

const catalog = buildCatalog(raw as unknown as RawCatchRateData);
const render = (entries: typeof EMPTY) =>
  renderToStaticMarkup(<Planner catalog={catalog} entries={entries} change={() => {}} reset={() => {}} />);

describe('crown planner page', () => {
  test('asks for catches first', () => {
    expect(render(EMPTY)).toContain('Paste your catch counts.');
  });

  test('asks for a trap once there are catches', () => {
    expect(render({ ...EMPTY, catches: EXAMPLE_CATCHES })).toContain('Choose a weapon and a base.');
  });

  test('ranks spots, the closest crowns, and totals for the example', () => {
    const html = render({ ...EMPTY, ...EXAMPLE_GEAR, catches: EXAMPLE_CATCHES });
    expect(html).toContain('Read catches for 9 mice.');
    expect(html).toContain('Best spot for crowns');
    expect(html).toContain('Mice that count');
    expect(html).toContain('Closest to the next crown');
    expect(html).toContain('Glazy Mouse');
    expect(html).toContain('Crowns so far');
    expect(html).toContain('/catch-rate-estimator?location=');
  });

  test('saved entries are checked before use', () => {
    expect(parseEntries({ catches: 'Glazy, 3', target: 'gold' })).toMatchObject({
      catches: 'Glazy, 3',
      target: 'gold',
    });
    expect(parseEntries({ target: 'ruby' })).toBeUndefined();
    expect(parseEntries({ weapons: 'nope' })).toBeUndefined();
    const weapons = Array.from({ length: 20 }, (_, i) => 'w' + i);
    expect(parseEntries({ weapons })?.weapons).toHaveLength(MAX_WEAPONS);
  });

  test('has a Markdown version', () => {
    const markdown = crownPlannerMarkdown();
    expect(markdown).toContain('| Diamond | 2,500 |');
    expect(markdown).toContain('[Open Crown planner](/crown-planner)');
  });
});
