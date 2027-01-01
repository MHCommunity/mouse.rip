import { describe, expect, test } from 'bun:test';

import catchRate from '@/data/generated/catch-rate.json';
import attraction from '@/data/generated/mice-attraction.json';
import stageData from '@/data/location-stages.json';
import { groupMiceByStage } from '@/lib/location-stage-mice';
import { locationStageMiceMarkdown } from '@/lib/location-stages-markdown';
import {
  NO_STAGE,
  compareStages,
  hasStageData,
  sortStages,
  stageGroupNotes,
  stageInfo,
  stageLocations,
  stageNote,
} from '@/lib/location-stages';
import type { AttractionRow } from '@/types';

/** Every stage string the data has, by location: the estimator's samples and the mouse pages' attraction rows. */
function dataStages(): Map<string, Set<string>> {
  const stages = new Map<string, Set<string>>();
  const add = (location: string, stage: string | null) => {
    if (!stage || stage === NO_STAGE) return;
    (stages.get(location) ?? stages.set(location, new Set()).get(location)!).add(stage);
  };
  for (const row of catchRate.populations as number[][])
    add(catchRate.locations[row[0]].name, catchRate.stages[row[1]]);
  for (const rows of Object.values(attraction as Record<string, AttractionRow[]>)) {
    for (const row of rows) add(row.location, row.stage);
  }
  return stages;
}

const row = (stage: string | null, rate: number, total_hunts: number | null = 500): AttractionRow => ({
  location: 'Seasonal Garden',
  stage,
  cheese: 'Gouda Cheese',
  charm: null,
  rate,
  total_hunts,
});

describe('location stage data', () => {
  test('every stage string in the data has a record or matches a pattern', () => {
    const missing: string[] = [];
    for (const [location, stages] of dataStages()) {
      for (const stage of stages) if (!stageInfo(location, stage)) missing.push(`${location}: ${stage}`);
    }
    expect(missing).toEqual([]);
    expect(dataStages().size).toBe(44);
  });

  test('each rule is either an exact stage or a pattern that compiles', () => {
    for (const location of stageLocations()) {
      const entry = (stageData as Record<string, { stages: Record<string, unknown>[] }>)[location];
      for (const rule of entry.stages) {
        expect(Boolean(rule.stage) !== Boolean(rule.pattern), `${location} ${JSON.stringify(rule)}`).toBe(true);
        if (typeof rule.pattern === 'string') expect(() => new RegExp(rule.pattern as string)).not.toThrow();
        expect(['timer', 'progress', 'item', 'choice', 'chance']).toContain(rule.changes as string);
      }
    }
  });

  test('every stage belongs to a listed group where the location lists them, and notes are filled in', () => {
    for (const [location, stages] of dataStages()) {
      const groups = stageGroupNotes(location).map((group) => group.name);
      for (const stage of stages) {
        const info = stageInfo(location, stage)!;
        if (groups.length) expect(groups, `${location}: ${stage}`).toContain(info.group);
        expect(info.note ?? '').not.toMatch(/\$\d/);
        expect(info.group).not.toMatch(/\$\d/);
      }
    }
  });

  test('pattern values are all in their order lists, so nothing sorts by accident', () => {
    for (const [location, stages] of dataStages()) {
      for (const stage of stages) {
        const { key } = stageInfo(location, stage)!;
        const entry = (stageData as Record<string, { stages: { pattern?: string; order?: string[][] }[] }>)[location];
        const rule = entry.stages[key[1]];
        rule.order?.forEach((values, i) => {
          if (values.length) expect(key[2 + i], `${location}: ${stage}`).toBeLessThan(values.length);
        });
      }
    }
  });

  test('notes follow the house style', () => {
    for (const [location, stages] of dataStages()) {
      for (const stage of stages) {
        const { note, groupNote } = stageInfo(location, stage)!;
        for (const text of [note, groupNote]) {
          if (text === undefined) continue;
          expect(text).not.toMatch(/[—·]/);
          expect(text).toMatch(/^[A-Z0-9$]/);
          expect(text).toMatch(/[.!]$/);
        }
      }
    }
  });
});

describe('stage order', () => {
  test('timer locations follow the cycle', () => {
    expect(sortStages('Seasonal Garden', ['Winter', 'Fall', 'Spring', 'Summer'])).toEqual([
      'Spring',
      'Summer',
      'Fall',
      'Winter',
    ]);
    expect(sortStages("Balack's Cove", ['High Tide', 'Low Tide', 'Medium Tide'])).toEqual([
      'Low Tide',
      'Medium Tide',
      'High Tide',
    ]);
    expect(sortStages('Toxic Spill', ['Knight', 'Archduke/Archduchess', 'Hero'])).toEqual([
      'Hero',
      'Knight',
      'Archduke/Archduchess',
    ]);
  });

  test('pattern captures sort by their order lists, not alphabetically', () => {
    expect(sortStages('Valour Rift', ['Floors 17-23 - Bard', 'Floors 9-15 - Bard', 'Outside', 'Eclipse'])).toEqual([
      'Outside',
      'Floors 9-15 - Bard',
      'Floors 17-23 - Bard',
      'Eclipse',
    ]);
    expect(sortStages('Moussu Picchu', ['Rain max', 'Rain low', 'Wind low'])).toEqual([
      'Rain low',
      'Rain max',
      'Wind low',
    ]);
  });

  test('a base variant sits with its stage', () => {
    expect(
      sortStages('Iceberg', ['Brutal Bulwark', 'Treacherous Tunnels (Magnet)', 'Treacherous Tunnels', 'Generals']),
    ).toEqual(['Treacherous Tunnels', 'Treacherous Tunnels (Magnet)', 'Brutal Bulwark', 'Generals']);
    expect(stageInfo('Iceberg', 'Bombing Run (Magnet)')).toMatchObject({
      group: 'Bombing Run',
      note: 'Bombing Run with the Magnet Base armed.',
      changes: 'item',
    });
  });

  test("'-' comes first and unknown stages last", () => {
    expect(sortStages('Seasonal Garden', ['Monsoon', 'Summer', NO_STAGE])).toEqual([NO_STAGE, 'Summer', 'Monsoon']);
    expect(compareStages('Nowhere', 'b', 'a')).toBeGreaterThan(0);
    expect(hasStageData('Meadow')).toBe(false);
    expect(stageInfo('Meadow', 'Spring')).toBeUndefined();
  });

  test('patterns fill notes and groups from their captures', () => {
    expect(stageInfo('Floating Islands', 'Hydro Palace - 3x Jade')).toMatchObject({
      group: 'Hydro islands',
      note: 'The Hydro vault with 3 Jade mods active.',
    });
    expect(stageNote('Whisker Woods Rift', 'Low/High/Medium')).toStartWith(
      'Rage in the Calm Clearing, Great Gnarled Tree, and Lagoon: Low, High, and Medium.',
    );
    // Moussu Picchu names its no-stage hunts, so a null stage has a note there.
    expect(stageInfo('Moussu Picchu', null)?.group).toBe('Any weather');
    expect(stageNote('Seasonal Garden', null)).toBeUndefined();
  });
});

describe('groupMiceByStage', () => {
  test('lists each mouse once, under its best stage, in game order', () => {
    const groups = groupMiceByStage('Seasonal Garden', [
      { name: 'Glazy Mouse', rows: [row('Winter', 300), row('Spring', 100)] },
      { name: 'Firefly Mouse', rows: [row('Summer', 900)] },
      { name: 'Penguin Mouse', rows: [row('Winter', 500)] },
    ])!;
    expect(groups.map((group) => [group.name, group.entries.map((entry) => entry.name)])).toEqual([
      ['Summer', ['Firefly Mouse']],
      ['Winter', ['Penguin Mouse', 'Glazy Mouse']],
    ]);
    expect(groups[0].note).toBe('Summer, when Tactical is the strongest power type.');
  });

  test('a mouse recorded in every stage goes under "Every stage"; small samples and charms do not count', () => {
    const everywhere = ['Spring', 'Summer', 'Fall', 'Winter'].map((stage) => row(stage, 200));
    const groups = groupMiceByStage('Seasonal Garden', [
      { name: 'Glazy Mouse', rows: everywhere },
      { name: 'Almost Mouse', rows: [...everywhere.slice(0, 3), row('Winter', 900, 10)] },
      { name: 'Charmed Mouse', rows: [{ ...row('Fall', 999), charm: 'Rainbow Charm' }, row('Spring', 50)] },
      { name: 'Unknown Mouse', rows: [] },
      { name: 'Old Mouse', rows: [row(null, 400)] },
    ])!;
    expect(groups.map((group) => [group.kind, group.name, group.entries.map((entry) => entry.name)])).toEqual([
      ['every', 'Every stage', ['Glazy Mouse']],
      // Almost Mouse's 10-hunt Winter row is too small to count, so Spring is its best trusted row.
      ['stage', 'Spring', ['Almost Mouse', 'Charmed Mouse']],
      ['unrecorded', 'Stage not recorded', ['Old Mouse']],
      ['none', 'No attraction data', ['Unknown Mouse']],
    ]);
  });

  test('stages that share a heading are grouped under it', () => {
    const fi = (stage: string, rate: number) => ({ ...row(stage, rate), location: 'Floating Islands' });
    const groups = groupMiceByStage('Floating Islands', [
      { name: 'Sky Glider Mouse', rows: [fi('Arcane Palace', 500), fi('Arcane Low', 10)] },
      { name: 'Kite Flyer Mouse', rows: [fi('Law High', 300)] },
      { name: 'Sky Greaser Mouse', rows: [fi('Launch Pad', 3000)] },
    ])!;
    expect(groups.map((group) => [group.name, group.stages])).toEqual([
      ['Launch Pad', ['Launch Pad']],
      ['Arcane islands', ['Arcane Palace']],
      ['Law islands', ['Law High']],
    ]);
  });

  test('a charm-only record names the required charm and never counts as every stage', () => {
    const groups = groupMiceByStage('Seasonal Garden', [
      {
        name: 'Charmed Mouse',
        rows: ['Winter', 'Spring'].map((stage) => ({ ...row(stage, 200), charm: 'Scholar Charm' })),
      },
    ])!;
    expect(groups[0].kind).toBe('stage');
    expect(groups[0].entries[0].best?.charm).toBe('Scholar Charm');
  });

  test('a location without stage records is left to the cheese grouping', () => {
    expect(groupMiceByStage('Meadow', [{ name: 'Glazy Mouse', rows: [] }])).toBeUndefined();
  });
});

describe('locationStageMiceMarkdown', () => {
  test('groups a staged location by stage, with notes', () => {
    const markdown = locationStageMiceMarkdown('Seasonal Garden', 24)!;
    expect(markdown).toStartWith('## 24 mice found here');
    expect(markdown).toContain('### Spring (');
    expect(markdown.indexOf('### Spring')).toBeLessThan(markdown.indexOf('### Winter'));
    expect(markdown).toContain('Spring, when Physical is the strongest power type.');
  });

  test('leaves other locations alone', () => {
    expect(locationStageMiceMarkdown('Meadow', 20)).toBeUndefined();
  });
});
