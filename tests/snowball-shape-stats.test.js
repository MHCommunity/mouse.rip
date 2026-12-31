import { expect, test } from 'bun:test';
import { shapeMap, shapeProfile } from '@/app/snowball-solver/data/shape-stats.js';

function board(first, second = []) {
  const cells = Array(66).fill('.');
  for (const i of first) cells[i] = '0';
  for (const i of second) cells[i] = '1';
  return { l: cells.join('') };
}

test('groups translated footprints but keeps mirrored and rotated shapes separate', () => {
  const { positions } = shapeProfile(
    [
      board([1, 2, 11, 12]),
      board([13, 14, 23, 24]),
      board([0, 1, 12, 13]),
      board([0, 11, 12, 23]),
      { l: '' },
      board([], [0, 1]),
    ],
    '0',
  );
  const map = shapeMap(positions, []);
  expect(map.total).toBe(4);
  expect(map.faces).toEqual(
    new Map([
      ['.##/##.', 2],
      ['##./.##', 1],
      ['#./##/.#', 1],
    ]),
  );
  expect(map.matches).toHaveLength(4);
});

test('conditions on all marks, counts repeats and keeps the orientation denominator independent', () => {
  const a = board([0, 1, 2]);
  const { positions } = shapeProfile([a, { ...a, gap: true }, board([1, 2, 3]), board([1, 12, 23])], '0');
  const map = shapeMap(positions, [1], '###');
  expect(map.total).toBe(4);
  expect(map.faces.get('#/#/#')).toBe(1);
  expect(map.n).toBe(3);
  expect(map.hits.slice(0, 4)).toEqual([2, 3, 3, 1]);
  expect(map.matches.map((p) => p.n)).toEqual([2, 1]);
  expect(shapeMap(positions, [1, 3]).matches).toHaveLength(1);
  expect(shapeMap(positions, [1, 65]).n).toBe(0);
});

test('neighbors count shared edges once per board and exclude corners, row wrap and absent shapes', () => {
  const side = board([0, 1], [11, 12]);
  const corner = board([0], [12]);
  const wrap = board([10], [11]);
  const boards = [side, corner, wrap, board([2]), board([], [5]), { l: '' }];
  for (const key of ['0', '1']) {
    const { pairs } = shapeProfile(boards, key);
    expect(pairs).toHaveLength(1);
    expect(pairs[0].n).toBe(3);
    expect(pairs[0].together).toBe(1);
  }
});
