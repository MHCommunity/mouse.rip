import { shapePath, solverColor, solverIcon, solverShape } from './solver-identity.js';
import { KINDS, SOLVER_NOTES, standing } from './solver-notes.js';
import { replayMeans } from './solver-stats.js';
import { count as plural, esc } from './text.js';

// Keep solver names such as prior-all-1-plan on one line.
const names = (s) => esc(s).replace(/\b[a-z]+(?:-[a-z0-9]+)+\b/g, '<span class="name">$&</span>');

const kindClass = (kind) => (kind === 'Trained model' ? 'trained' : 'rules');

// FNV-1a, then mulberry32: a small seeded random function, so each solver's art is the same on every load.
const hash = (s) => {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h >>> 0;
};
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const W = 600;
const H = 88;
const n1 = (v) => Math.round(v * 10) / 10;

// A smooth wave across the banner: random points joined with Catmull-Rom curves.
const squiggle = (rand) => {
  const steps = 4 + Math.floor(rand() * 4);
  const amp = 14 + rand() * 18;
  const phase = rand() * Math.PI * 2;
  const tilt = (rand() - 0.5) * 24;
  const pts = Array.from({ length: steps + 3 }, (_, i) => {
    const x = -W / steps + (i * W) / steps;
    return [x, H / 2 + tilt * (x / W - 0.5) + amp * Math.sin(phase + i * 2.1) + (rand() - 0.5) * 10];
  });
  let d = `M${n1(pts[1][0])},${n1(pts[1][1])}`;
  for (let i = 1; i < pts.length - 2; i++) {
    const [p0, p1, p2, p3] = [pts[i - 1], pts[i], pts[i + 1], pts[i + 2]];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${n1(c1[0])},${n1(c1[1])} ${n1(c2[0])},${n1(c2[1])} ${n1(p2[0])},${n1(p2[1])}`;
  }
  return d;
};

/**
 * A solver's banner art, the same on every load.
 *
 * It's a faint tint of the solver's color, one flowing line and a scatter of its shape, with one
 * large outline. Colors come from currentColor, so the art follows the --sv-* token in both schemes.
 *
 * @param {string} key The solver.
 *
 * @return {string} An inline <svg>.
 */
const solverArt = (key) => {
  const rand = seeded(hash(key));
  const id = 'art-' + key.replace(/[^\w-]/g, '');
  // Every mark reuses one copy of the shape, drawn at radius 10 and scaled.
  const mark = (x, y, r, turn, attrs) =>
    `<use href="#${id}" transform="translate(${n1(x)} ${n1(y)}) rotate(${Math.round(turn)}) scale(${n1(r / 10)})" ${attrs}/>`;

  // The large outline sits inside the middle 400 units, which stay in view on a phone.
  const big = 22 + rand() * 6;
  const bigX = rand() < 0.5 ? 120 + rand() * 90 : W - 120 - rand() * 90;
  const placed = [[bigX, H / 2 + (rand() - 0.5) * 8, big]];
  let marks = mark(placed[0][0], placed[0][1], big, rand() * 360, `class="big" stroke-width="${n1(15 / big)}"`);

  const count = 7 + Math.floor(rand() * 4);
  for (let tries = 0, n = 0; n < count && tries < 200; tries++) {
    const r = 3 + rand() ** 2 * 10;
    // Pointed shapes reach about 1.4 times r, so this keeps every mark whole.
    const x = 40 + rand() * (W - 80);
    const y = 1.4 * r + 4 + rand() * (H - 2.8 * r - 8);
    if (placed.some(([px, py, pr]) => Math.hypot(px - x, py - y) < pr + r + 10)) continue;
    placed.push([x, y, r]);
    n++;
    const outline = rand() < 0.35;
    marks += mark(
      x,
      y,
      r,
      rand() * 360,
      outline ? `class="line" stroke-width="${n1(15 / r)}"` : `fill-opacity="${n1(0.35 + rand() * 0.45)}"`,
    );
  }

  return (
    `<svg class="solverArt" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style="color:${solverColor(key)}">` +
    `<defs><path id="${id}" d="${shapePath(solverShape(key), 10)}"/></defs>` +
    `<rect class="tint" width="${W}" height="${H}"/>` +
    `<path class="wave" d="${squiggle(rand)}"/>` +
    marks +
    '</svg>'
  );
};

// The same average the Stats tab shows, over the games every solver replayed.
const average = (row) =>
  row
    ? `<p class="cardAverage"><b>${row.mean.toFixed(2)}</b> throws on average over ${plural(row.n, 'replayed game')}</p>`
    : '';

const card = (note, now, row) => {
  const { key, name, kind, lead, points = [] } = note;
  return (
    `<article class="solverCard" id="solver-${esc(key)}" style="--c:${solverColor(key)}">` +
    solverArt(key) +
    '<div class="cardBody">' +
    `<h3>${solverIcon(key, 18)}${esc(name)}</h3>` +
    `<p class="cardMeta"><button type="button" class="kind ${kindClass(kind)}" data-tip="${esc(KINDS[kind])}" aria-describedby="kind-${kindClass(kind)}">${esc(kind)}</button>${esc(standing(note, now))}</p>` +
    average(row) +
    `<p>${names(lead)}</p>` +
    (points.length ? `<ul>${points.map((p) => `<li>${names(p)}</li>`).join('')}</ul>` : '') +
    '</div></article>'
  );
};

/**
 * The Solvers tab's cards, with the current default first.
 *
 * @param {Object} summary The summary: {now, replay}.
 *
 * @return {string} HTML.
 */
const solverCards = ({ now, replay }) => {
  const rows = new Map(replayMeans(replay).rows.map((row) => [row.name, row]));
  return SOLVER_NOTES.toSorted((a, b) => (b.key === now?.regular) - (a.key === now?.regular))
    .map((note) => card(note, now, rows.get(note.key)))
    .join('');
};

/**
 * Fill the Solvers tab once, so later calls do nothing.
 *
 * @param {HTMLElement} el      The tab's container.
 * @param {Object}      summary The summary: {now, replay}.
 */
const drawSolverNotes = (el, summary) => {
  if (el.childElementCount) return;
  el.innerHTML =
    '<h2>How the solvers work</h2>' +
    `<div class="solverCards">${solverCards(summary)}</div>` +
    Object.entries(KINDS)
      .map(([kind, text]) => `<span id="kind-${kindClass(kind)}" hidden>${esc(text)}</span>`)
      .join('');
};

export { drawSolverNotes, hash, seeded, solverArt, solverCards };
