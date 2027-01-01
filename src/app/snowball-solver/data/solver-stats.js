// Pure aggregation for the Stats page charts. No DOM here, so the tests can load it.

/**
 * The mean of some numbers with a normal-approximation 95% interval.
 *
 * @param {number[]} values The numbers.
 *
 * @return {{n: number, mean: number, half: number, lo: number, hi: number}} The count, mean and interval.
 */
const meanInterval = (values) => {
  const n = values.length;
  if (!n) return { n: 0, mean: NaN, half: NaN, lo: NaN, hi: NaN };
  let sum = 0;
  for (const v of values) sum += v;
  const mean = sum / n;
  let ss = 0;
  for (const v of values) ss += (v - mean) ** 2;
  const half = n < 2 ? 0 : 1.96 * Math.sqrt(ss / (n - 1) / n);
  return { n, mean, half, lo: mean - half, hi: mean + half };
};

/**
 * Every replayed game in which all the given solvers have a score.
 *
 * @param {Array[]}  games   Replay rows: [dayIndex, throws per solver...].
 * @param {number[]} columns Solver indexes into the replay's solver list.
 *
 * @return {Array[]} The games every one of them played.
 */
const sharedGames = (games, columns) => games.filter((g) => columns.every((i) => g[i + 1] != null));

// Shadow strategies replay alongside the others for comparison, but no hunter is assigned them.
const SHADOW = new Set(['shape-reveal-1', 'follow-up-1']);

/**
 * The replay columns for solvers hunters can be assigned.
 *
 * @param {Object} replay The replay: {solvers}.
 *
 * @return {number[]} Solver indexes.
 */
const publicColumns = (replay) => replay.solvers.flatMap((name, i) => (SHADOW.has(name) ? [] : [i]));

// How many games took each throw count.
const tally = (values) => {
  const counts = new Map();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return counts;
};

// The first and last replay day of some games.
const span = (games) => ({ first: Math.min(...games.map((g) => g[0])), last: Math.max(...games.map((g) => g[0])) });

/**
 * Average throws for each replay solver over the games they all played, best first.
 *
 * @param {Object}   replay  The replay: {solvers, games}.
 * @param {number[]} columns The solvers to compare.
 *
 * @return {{games: number, rows: Object[]}} The shared game count and one row per solver, with
 *                                           counts: games by throws to clear.
 */
const replayMeans = (replay, columns = publicColumns(replay)) => {
  const games = sharedGames(replay.games, columns);
  const rows = games.length
    ? columns
        .map((i) => {
          const values = games.map((g) => g[i + 1]);
          return { name: replay.solvers[i], i, ...meanInterval(values), counts: tally(values), ...span(games) };
        })
        .toSorted((a, b) => a.mean - b.mean)
    : [];
  return { games: games.length, rows };
};

/**
 * Average throws for each replay solver over every game it played, best first. Solvers added later
 * only count the days they ran, so the days they missed don't count against them.
 *
 * @param {Object}   replay  The replay: {solvers, games}.
 * @param {number[]} columns The solvers to compare.
 *
 * @return {Object[]} One row per solver, with counts (games by throws to clear) and the first and last day it played.
 */
const replayAllDays = (replay, columns = publicColumns(replay)) =>
  columns
    .map((i) => {
      const games = sharedGames(replay.games, [i]);
      const values = games.map((g) => g[i + 1]);
      return games.length
        ? { name: replay.solvers[i], i, ...meanInterval(values), counts: tally(values), ...span(games) }
        : null;
    })
    .filter(Boolean)
    .toSorted((a, b) => a.mean - b.mean);

/**
 * Compare two replay solvers on the games both played.
 *
 * @param {Array[]} games Replay rows.
 * @param {number}  a     First solver index.
 * @param {number}  b     Second solver index.
 *
 * @return {Object} Wins for each side, ties, and the throws b saved per game.
 */
const headToHead = (games, a, b) => {
  const both = sharedGames(games, [a, b]);
  const saved = both.map((g) => g[a + 1] - g[b + 1]);
  return {
    n: both.length,
    aWins: saved.filter((v) => v < 0).length,
    bWins: saved.filter((v) => v > 0).length,
    ties: saved.filter((v) => v === 0).length,
    saved,
    savedMean: meanInterval(saved),
  };
};

/**
 * Whether a live board counts toward throw averages: finished, with a full throw log, from a day that's over.
 *
 * @param {Object} board A board from unpack(). Its `c` is already false for boards in the data's gaps.
 * @param {number} last  The last day index to include.
 *
 * @return {boolean} Whether to count it.
 */
const counted = (board, last) => board.c && !board.gap && board.d <= last;

/**
 * The last day index that's fully over, leaving out today if the data has it.
 *
 * @param {string[]} days  The data's days, YYYY-MM-DD, oldest first.
 * @param {string}   today Today's date, YYYY-MM-DD.
 *
 * @return {number} The index of the last whole day, or -1.
 */
const lastWholeDay = (days, today) => (today ? days.findLastIndex((day) => day < today) : days.length - 1);

/**
 * Turn the summary's live counts back into one entry per board.
 *
 * @param {Array[]} live Rows of [day, solver, deluxe, throws to clear or 0, how many].
 *
 * @return {Object[]} Boards with what liveMeans(), mainSolvers() and perDay() read.
 */
const liveBoards = (live) =>
  live.flatMap(([d, a, u, length, n]) =>
    Array.from({ length: n }, () => ({ d, a, u, c: length > 0, gap: false, t: { length } })),
  );

/**
 * Average throws to clear by assigned solver, split by board type, best first.
 *
 * @param {Object[]} boards Boards from unpack().
 * @param {number}   last   The last day index to include.
 * @param {number}   min    Leave out a solver, or one of its board types, with fewer finished boards than this.
 *
 * @return {Object[]} One row per solver: {a, all, regular, deluxe}, each a meanInterval or null.
 */
const liveMeans = (boards, last, min = 1) => {
  const by = new Map();
  for (const b of boards) {
    if (!counted(b, last)) continue;
    if (!by.has(b.a)) by.set(b.a, { all: [], regular: [], deluxe: [] });
    const row = by.get(b.a);
    row.all.push(b.t.length);
    (b.u ? row.deluxe : row.regular).push(b.t.length);
  }
  const keep = (values) => (values.length >= min ? meanInterval(values) : null);
  return [...by]
    .map(([a, row]) => ({ a, all: keep(row.all), regular: keep(row.regular), deluxe: keep(row.deluxe) }))
    .filter((row) => row.all)
    .toSorted((p, q) => p.all.mean - q.all.mean);
};

/**
 * The solvers with at least a share of the boards, largest first, at most `max` of them. The rest go in "other".
 *
 * @param {Object[]} boards Boards from unpack().
 * @param {number}   share  The smallest share of boards a main solver has, 0 to 1.
 * @param {number}   max    The most main solvers.
 *
 * @return {number[]} Solver indexes. Boards with no known solver (-1) are never main.
 */
const mainSolvers = (boards, share = 0.01, max = 7) => {
  const counts = new Map();
  for (const b of boards) if (b.a >= 0) counts.set(b.a, (counts.get(b.a) ?? 0) + 1);
  return [...counts]
    .filter(([, n]) => n >= share * boards.length)
    .toSorted((p, q) => q[1] - p[1])
    .slice(0, max)
    .map(([a]) => a);
};

/**
 * Boards and average throws per day for each main solver, with everything else as "other".
 *
 * @param {Object[]} boards Boards from unpack().
 * @param {number[]} main   Main solver indexes, from mainSolvers().
 * @param {number}   last   The last day index to include.
 * @param {number}   min    The fewest finished boards a day needs to get an average.
 *
 * @return {Object} days (indexes with any boards), keys (main then 'other' if any), and per key per day:
 *                  counts[key][day] boards, means[key][day] a meanInterval or null.
 */
const perDay = (boards, main, last, min = 20) => {
  const keyOf = new Map(main.map((a) => [a, a]));
  const keys = [...main];
  const counts = new Map(keys.map((k) => [k, new Map()]));
  const finished = new Map(keys.map((k) => [k, new Map()]));
  const days = new Set();
  for (const b of boards) {
    if (b.d > last) continue;
    const key = keyOf.get(b.a) ?? 'other';
    if (!counts.has(key)) {
      keys.push(key);
      counts.set(key, new Map());
      finished.set(key, new Map());
    }
    days.add(b.d);
    counts.get(key).set(b.d, (counts.get(key).get(b.d) ?? 0) + 1);
    if (counted(b, last)) {
      const list = finished.get(key);
      if (!list.has(b.d)) list.set(b.d, []);
      list.get(b.d).push(b.t.length);
    }
  }
  const dayList = [...days].toSorted((p, q) => p - q);
  const means = new Map(
    keys.map((k) => [
      k,
      new Map(
        dayList.map((d) => {
          const values = finished.get(k).get(d) ?? [];
          return [d, values.length >= min ? meanInterval(values) : null];
        }),
      ),
    ]),
  );
  // Keep "other" last.
  keys.sort((p, q) => (p === 'other') - (q === 'other'));
  return { days: dayList, keys, counts, means };
};

/**
 * Tick values for a zoomed axis, about `target` of them on a 1, 2 or 5 step.
 *
 * @param {number} lo     Lowest value.
 * @param {number} hi     Highest value.
 * @param {number} target Roughly how many ticks.
 *
 * @return {{lo: number, hi: number, step: number, ticks: number[]}} The padded range and its ticks.
 */
const niceTicks = (lo, hi, target = 5) => {
  if (!(hi > lo)) {
    lo -= 0.5;
    hi += 0.5;
  }
  const raw = (hi - lo) / Math.max(1, target);
  const mag = 10 ** Math.floor(Math.log10(raw));
  // The smallest clean step that keeps the tick count near the target.
  const step = [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10, 20]
    .map((m) => m * mag)
    .find((s) => Math.ceil(hi / s - 1e-6) - Math.floor(lo / s + 1e-6) <= target + 1);
  const start = Math.round(Math.floor(lo / step + 1e-6) * step * 1e6) / 1e6;
  const end = Math.round(Math.ceil(hi / step - 1e-6) * step * 1e6) / 1e6;
  const ticks = [];
  for (let v = start; v <= end + step / 1e6; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return { lo: start, hi: end, step, ticks };
};

export {
  counted,
  headToHead,
  lastWholeDay,
  liveBoards,
  liveMeans,
  mainSolvers,
  meanInterval,
  niceTicks,
  perDay,
  publicColumns,
  replayAllDays,
  replayMeans,
  sharedGames,
  SHADOW,
};
