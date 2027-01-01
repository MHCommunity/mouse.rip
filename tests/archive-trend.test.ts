import { expect, test } from 'bun:test';
import { readArchive } from '@/lib/hunt-archive';
import { readTrend, summarizeTrend } from '@/lib/archive-trend';
import { archiveFixture, trendFixture, trendSelection } from './fixtures/hunt-archive';

const archive = readArchive(archiveFixture());

test('trend pooling weights catches and keeps both kinds of empty month distinct', () => {
  const data = readTrend(trendFixture(), archive, trendSelection);
  expect(summarizeTrend(data)).toEqual({
    observed: 62,
    catches: 210,
    drops: 21,
    quantity: 42,
    likelihood: 10,
    perCatch: 0.2,
  });
  expect(summarizeTrend([data[0]])).toMatchObject({ likelihood: 0, catches: 10, perCatch: 0 });
  expect(summarizeTrend([data[1]])).toMatchObject({ likelihood: null, catches: null, drops: null, quantity: null });
  expect(summarizeTrend([data[2]])).toMatchObject({ likelihood: null, catches: 0, drops: 0, quantity: 0 });
});

test('monthly loot must match the selected IDs and every month of the pinned archive', () => {
  const changes: ((v: ReturnType<typeof trendFixture>) => void)[] = [
    (v) => {
      v.meta.snapshot_id = 'other';
    },
    (v) => {
      v.meta.item++;
    },
    (v) => {
      v.meta.location++;
    },
    (v) => {
      v.meta.mouse++;
    },
    (v) => {
      v.data.pop();
      v.meta.count--;
    },
    (v) => {
      v.data.reverse();
    },
    (v) => {
      v.data[1].catches = 0;
    },
    (v) => {
      v.data[0].observed_days++;
    },
    (v) => {
      v.data[0].coverage = 'complete';
    },
    (v) => {
      v.data[0].drop_hunts = 11;
    },
    (v) => {
      v.data[0].total_quantity = 1;
    },
    (v) => {
      v.data[0].catches = 18;
    },
    (v) => {
      v.data[3].total_quantity = 20;
    },
  ];
  for (const change of changes) {
    const fixture = trendFixture();
    change(fixture);
    expect(() => readTrend(fixture, archive, trendSelection)).toThrow();
  }
});
