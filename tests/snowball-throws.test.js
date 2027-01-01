import { describe, expect, test } from 'bun:test';
import { ALPHABET } from '@/app/snowball-solver/data/feeds';
import { cellOrder, landed, medianThrow, pickGame, tally } from '@/app/snowball-solver/data/throws.js';

const idx = Object.fromEntries([...ALPHABET].map((c, i) => [c, i]));
const code = (...tiles) => tiles.map((i) => ALPHABET[i]).join('');
const board = (t, r, extra = {}) => ({ t, r, gap: false, ...extra });

// Tile 0 gets throws 1 and 3 of one game and throw 1 of another. Tile 10 is column 11.
const boards = [board(code(0, 1, 0), 'hmh'), board(code(0, 10), 'cm'), board(code(1, 2, 3, 4), 'hmhm', { gap: true })];

describe('board of every throw', () => {
  test('counts throws and hits per tile, gaps included', () => {
    const data = tally(boards, idx);
    expect(data.total).toBe(9);
    expect(Array.from(data.throws.subarray(0, 5))).toEqual([3, 2, 1, 1, 1]);
    expect(Array.from(data.hits.subarray(0, 5))).toEqual([3, 1, 0, 1, 0]);
    expect(data.throws[10]).toBe(1);
    expect(data.hits[10]).toBe(0);
  });
  test('the longest gap-free game sets the throw numbers', () => {
    expect(tally(boards, idx).len).toBe(3);
  });
  test('counts throws by throw number from gap-free games only', () => {
    const data = tally(boards, idx);
    const span = data.len + 1;
    const at = (tile) => Array.from(data.byThrow.subarray(tile * span + 1, tile * span + span));
    expect(at(0)).toEqual([2, 0, 1]);
    expect(at(1)).toEqual([0, 1, 0]);
    expect(at(2)).toEqual([0, 0, 0]);
    expect(Array.from(data.hitsByThrow.subarray(span + 1, 2 * span))).toEqual([0, 0, 0]);
  });
  test('the median throw number at a tile', () => {
    const data = tally(boards, idx);
    expect(medianThrow(data, 0)).toBe(1);
    expect(medianThrow(data, 1)).toBe(2);
    expect(medianThrow(data, 10)).toBe(2);
    expect(medianThrow(data, 2)).toBeNull();
    const even = tally([board(code(5), 'h'), board(code(0, 5), 'mh')], idx);
    expect(medianThrow(even, 5)).toBe(1.5);
  });
  test('orders dots by throw number, with gap boards last', () => {
    const data = tally(boards, idx);
    expect(Array.from(data.start.subarray(1))).toEqual([0, 2, 4, 5, 9]);
    expect(Array.from(data.tile)).toEqual([0, 0, 1, 10, 0, 1, 2, 3, 4]);
    expect(Array.from(data.hit)).toEqual([1, 1, 0, 0, 1, 1, 0, 1, 0]);
    expect(Array.from(data.rank)).toEqual([0, 1, 0, 0, 2, 1, 0, 0, 0]);
  });
  test('counts the dots shown by each throw number', () => {
    const data = tally(boards, idx);
    expect([1, 2, 3].map((n) => landed(data, n))).toEqual([2, 4, 9]);
  });
  test('fills every cell of a tile once, in a fixed order', () => {
    const order = cellOrder(7, 5);
    expect(order).toHaveLength(35);
    expect(new Set(order).size).toBe(35);
    expect(cellOrder(7, 5)).toBe(order);
  });
  test('picks a game that threw at the tile and the throw that did', () => {
    const games = boards.slice(0, 2);
    expect(pickGame(games, ALPHABET[1], () => 0)).toEqual({ board: games[0], at: 2 });
    expect(pickGame(games, ALPHABET[0], () => 0.99)).toEqual({ board: games[1], at: 1 });
    expect(pickGame(games, ALPHABET[9])).toBeNull();
  });
});
