// The Stats page charts: same-board replays and live boards. Hand-drawn SVG, sharing the page's
// tooltip (data-tip) and keyboard handling (prepareChart).
import {
  headToHead,
  lastWholeDay,
  liveMeans,
  mainSolvers,
  niceTicks,
  perDay,
  publicColumns,
  replayAllDays,
  replayMeans,
} from './solver-stats.js';
import { shapePath, solverColor, solverIcon, solverMark } from './solver-identity.js';
import { solverHref, solverLink } from './solver-notes.js';
import { nthThrow } from './stats.js';
import { esc, fmt, pct } from './text.js';

const $ = (id) => document.getElementById(id);
const sum = (values) => values.reduce((a, b) => a + b, 0);
const signed = (v, d = 2) => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toFixed(d);
const MIN_LIVE = 30;
const MIN_DAY = 20;

const frame = (svg, h) => {
  const w = svg.clientWidth || 500;
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.setAttribute('height', h);
  return w;
};
const empty = (svg, h, text) => {
  const w = frame(svg, h);
  svg.innerHTML = `<text x="${w / 2}" y="${h / 2}" text-anchor="middle">${esc(text)}</text>`;
};

let measure;
const textWidth = (s, px = 14, weight = 600) => {
  measure ??= document.createElement('canvas').getContext('2d');
  const family =
    getComputedStyle(document.querySelector('.snowball-data')).getPropertyValue('--display').trim() || 'sans-serif';
  measure.font = `${weight} ${px}px ${family}`;
  return measure.measureText(s).width;
};

const decimals = (step) => String(+step.toFixed(6)).split('.')[1]?.length ?? 0;
// A column with a rounded data end and a square baseline.
const column = (x, top, w, bottom, fill, round = true) => {
  const h = bottom - top;
  if (h <= 0) return '';
  const r = round ? Math.min(4, h, w / 2) : 0;
  return `<path d="M${x},${bottom}V${top + r}Q${x},${top} ${x + r},${top}H${x + w - r}Q${x + w},${top} ${x + w},${top + r}V${bottom}Z" fill="${fill}"/>`;
};
// A transparent column or row that carries a tooltip, so readers aim at a band, not a 2px line.
const band = (x, y, w, h, tip) =>
  `<rect class="col" x="${x}" y="${y}" width="${w}" height="${h}" data-tip="${esc(tip)}"/>`;

/**
 * Fill a legend. Each entry shows its solver's icon, the same shape and color as its marks.
 *
 * @param {HTMLElement} el    The legend element.
 * @param {Object[]}    items {label, solver} or {label, icon} with the icon's markup.
 */
const legend = (el, items) => {
  el.innerHTML = items.map((it) => `<span>${it.icon ?? solverIcon(it.solver)}${esc(it.label)}</span>`).join('');
};
// The Regular vs Deluxe key: a neutral outline and fill, since the shape itself changes by solver.
const fillKey = (filled) =>
  `<svg class="solverIcon" width="12" height="12" viewBox="-7 -7 14 14" aria-hidden="true"><path d="${shapePath('circle', filled ? 5 : 4.6)}" ${filled ? 'fill="var(--soft)"' : 'fill="none" stroke="var(--soft)" stroke-width="2"'}/></svg>`;
// A solver's name with its icon in front, for table cells and captions.
const named = (solver, text = solver) =>
  `<span class="who">${solverLink(solver, solverIcon(solver) + esc(text))}</span>`;

// A table cell: plain text, or {solver, text} for a solver's name with its icon.
const cellHtml = (c) => (c && typeof c === 'object' ? named(c.solver, c.text) : esc(c));

/**
 * Fill a table view, the plain-text twin of a chart.
 *
 * @param {string}   id   The container's ID.
 * @param {Array}    head Column headings. Columns after the first are numeric.
 * @param {Array[]}  rows Cell values.
 */
const table = (id, head, rows) => {
  $(id).innerHTML =
    `<table><thead><tr>${head.map((h, i) => `<th${i ? ' class="n"' : ''} scope="col">${cellHtml(h)}</th>`).join('')}</tr></thead><tbody>` +
    rows
      .map(
        (r) =>
          `<tr>${r.map((c, i) => (i ? `<td class="n">${cellHtml(c)}</td>` : `<th scope="row">${cellHtml(c)}</th>`)).join('')}</tr>`,
      )
      .join('') +
    '</tbody></table>';
};
// A row label in a chart: the solver's icon, then its name in ink.
const rowLabel = (solver, label, y) => {
  const text = `<text class="lbl" x="20" y="${y + 5}">${esc(label)}</text>`;
  const href = solverHref(solver);
  return solverMark(solver, 8, y, 4.5) + (href ? `<a class="solverLink" href="${href}">${text}</a>` : text);
};
const labelSpace = (rows) => 20 + Math.ceil(Math.max(...rows.map((r) => textWidth(r.label)))) + 18;

/**
 * A sorted dot plot: the solver's shape at the mean on a thin 95% error bar, with the mean beside it. The axis is
 * zoomed to the data.
 *
 * @param {SVGElement} svg  The chart.
 * @param {Object[]}   rows {solver, label, mean, lo, hi, tip}, in display order.
 * @param {Function}   prepareChart Makes the marks keyboard reachable.
 */
const dotPlot = (svg, rows, prepareChart) => {
  const rowH = 26;
  const cap = 4;
  const T = 4;
  const Bm = 30;
  const h = T + rows.length * rowH + Bm;
  const w = frame(svg, h);
  const L = labelSpace(rows);
  const R = 50;
  const ticks = niceTicks(
    Math.min(...rows.map((r) => r.lo)),
    Math.max(...rows.map((r) => r.hi)),
    Math.max(2, Math.floor((w - L - R) / 90)),
  );
  const x = (v) => L + ((w - L - R) * (v - ticks.lo)) / (ticks.hi - ticks.lo);
  const d = decimals(ticks.step);
  let g = ticks.ticks
    .map(
      (t) =>
        `<line class="grid" x1="${x(t)}" x2="${x(t)}" y1="${T}" y2="${h - Bm}"/><text x="${x(t)}" y="${h - 10}" text-anchor="middle">${t.toFixed(d)}</text>`,
    )
    .join('');
  rows.forEach((r, i) => {
    const y = T + rowH * (i + 0.5);
    const lo = x(r.lo);
    const hi = x(r.hi);
    g +=
      band(0, T + rowH * i, w, rowH, r.tip) +
      rowLabel(r.solver, r.label, y) +
      `<path class="err" d="M${lo},${y}H${hi}M${lo},${y - cap}V${y + cap}M${hi},${y - cap}V${y + cap}" stroke="${solverColor(r.solver)}"/>` +
      solverMark(r.solver, x(r.mean), y, 5.5, 'class="dot"') +
      `<text class="val" x="${hi + 8}" y="${y + 5}">${r.mean.toFixed(2)}</text>`;
  });
  svg.innerHTML = g;
  prepareChart(svg);
};

/**
 * One row per solver with its shape in outline for Regular and filled for Deluxe, and the difference at the right.
 *
 * @param {SVGElement} svg  The chart.
 * @param {Object[]}   rows {solver, label, regular, deluxe, tip}, each side a meanInterval.
 * @param {Function}   prepareChart Makes the marks keyboard reachable.
 */
const dumbbell = (svg, rows, prepareChart) => {
  const rowH = 34;
  const T = 24;
  const Bm = 30;
  const h = T + rows.length * rowH + Bm;
  const w = frame(svg, h);
  const L = labelSpace(rows);
  const R = 58;
  const values = rows.flatMap((r) => [r.regular.mean, r.deluxe.mean]);
  const ticks = niceTicks(Math.min(...values), Math.max(...values), Math.max(2, Math.floor((w - L - R) / 90)));
  const x = (v) => L + ((w - L - R - 8) * (v - ticks.lo)) / (ticks.hi - ticks.lo);
  const d = decimals(ticks.step);
  let g = ticks.ticks
    .map(
      (t) =>
        `<line class="grid" x1="${x(t)}" x2="${x(t)}" y1="${T}" y2="${h - Bm}"/><text x="${x(t)}" y="${h - 10}" text-anchor="middle">${t.toFixed(d)}</text>`,
    )
    .join('');
  g += `<text x="${w}" y="${T - 8}" text-anchor="end">Deluxe −&#160;Regular</text>`;
  rows.forEach((r, i) => {
    const y = T + rowH * (i + 0.5);
    const a = x(r.regular.mean);
    const b = x(r.deluxe.mean);
    const c = solverColor(r.solver);
    g +=
      band(0, T + rowH * i, w, rowH, r.tip) +
      rowLabel(r.solver, r.label, y) +
      `<line x1="${a}" x2="${b}" y1="${y}" y2="${y}" stroke="${c}" stroke-width="2" stroke-opacity=".45"/>` +
      solverMark(r.solver, a, y, 5.5, `class="ring" stroke="${c}"`) +
      solverMark(r.solver, b, y, 5.5, 'class="dot"') +
      `<text class="val" x="${w}" y="${y + 5}" text-anchor="end">${signed(r.deluxe.mean - r.regular.mean)}</text>`;
  });
  svg.innerHTML = g;
  prepareChart(svg);
};

// Day bands shared by the per-day column and line charts, so the two read as one timeline.
const dayAxis = (w, days, L, R, label) => {
  const slot = (w - L - R) / days.length;
  const every = Math.ceil(52 / slot);
  return {
    slot,
    cx: (i) => L + slot * (i + 0.5),
    labels: (h) =>
      days
        .map((d, i) =>
          (days.length - 1 - i) % every === 0
            ? `<text x="${L + slot * (i + 0.5)}" y="${h - 8}" text-anchor="middle">${esc(label(d))}</text>`
            : '',
        )
        .join(''),
  };
};

const stacked = (svg, data, { name, color, day }, prepareChart) => {
  const h = 260;
  const L = 48;
  const R = 6;
  const T = 22;
  const Bm = 28;
  const w = frame(svg, h);
  const { days, keys, counts } = data;
  const n = (k, d) => counts.get(k).get(d) ?? 0;
  const totals = days.map((d) => keys.reduce((s, k) => s + n(k, d), 0));
  const ticks = niceTicks(0, Math.max(...totals), 4);
  const y = (v) => T + (h - T - Bm) * (1 - v / ticks.hi);
  const axis = dayAxis(w, days, L, R, day);
  const bw = Math.min(24, axis.slot * 0.6);
  let g = ticks.ticks
    .map(
      (t) =>
        `<line class="grid" x1="${L}" x2="${w - R}" y1="${y(t)}" y2="${y(t)}"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end">${fmt(t)}</text>`,
    )
    .join('');
  days.forEach((d, i) => {
    const parts = keys.map((k) => [k, n(k, d)]).filter(([, v]) => v > 0);
    const tip =
      `${day(d)}: ${fmt(totals[i])} boards\n` +
      parts
        .toReversed()
        .map(([k, v]) => `${fmt(v)} ${name(k)} (${v / totals[i] < 0.01 ? 'under 1%' : pct(v, totals[i], 0)})`)
        .join('\n');
    g += band(L + axis.slot * i, T, axis.slot, h - T - Bm, tip);
    let base = 0;
    const x0 = axis.cx(i) - bw / 2;
    parts.forEach(([k, v], j) => {
      const bottom = y(base) - (j ? 1 : 0);
      base += v;
      const top = y(base) + (j < parts.length - 1 ? 1 : 0);
      g += column(x0, top, bw, bottom, color(k), j === parts.length - 1);
    });
    if (axis.slot >= 44)
      g += `<text class="val" x="${axis.cx(i)}" y="${y(totals[i]) - 7}" text-anchor="middle">${fmt(totals[i])}</text>`;
  });
  svg.innerHTML = g + axis.labels(h);
  prepareChart(svg);
};

const dayLines = (svg, data, series, { name, color, who, day }, prepareChart) => {
  const h = 260;
  const L = 48;
  const R = 6;
  const T = 12;
  const Bm = 28;
  const w = frame(svg, h);
  const { days, means } = data;
  const values = series.flatMap((k) => days.map((d) => means.get(k).get(d)?.mean).filter((v) => v != null));
  const ticks = niceTicks(Math.min(...values), Math.max(...values), 4);
  const y = (v) => T + ((h - T - Bm) * (ticks.hi - v)) / (ticks.hi - ticks.lo);
  const axis = dayAxis(w, days, L, R, day);
  const d0 = decimals(ticks.step);
  let g = ticks.ticks
    .map(
      (t) =>
        `<line class="grid" x1="${L}" x2="${w - R}" y1="${y(t)}" y2="${y(t)}"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end">${t.toFixed(d0)}</text>`,
    )
    .join('');
  days.forEach((d, i) => {
    const rows = series
      .map((k) => [k, means.get(k).get(d)])
      .filter(([, m]) => m)
      .toSorted((p, q) => p[1].mean - q[1].mean);
    const tip = rows.length
      ? `${day(d)}\n` +
        rows.map(([k, m]) => `${m.mean.toFixed(2)} ${name(k)} (±${m.half.toFixed(2)}, ${fmt(m.n)} boards)`).join('\n')
      : `${day(d)}\nNo solver finished ${MIN_DAY} boards`;
    g += band(L + axis.slot * i, T, axis.slot, h - T - Bm, tip);
  });
  for (const k of series) {
    let run = [];
    const runs = [run];
    days.forEach((d, i) => {
      const m = means.get(k).get(d);
      if (m) run.push([axis.cx(i), y(m.mean)]);
      else runs.push((run = []));
    });
    for (const r of runs)
      if (r.length > 1)
        g += `<polyline fill="none" stroke="${color(k)}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points="${r.map((p) => p.join(',')).join(' ')}"/>`;
    for (const r of runs) for (const [px, py] of r) g += solverMark(who(k), px, py, 4.5, 'class="dot"');
  }
  svg.innerHTML = g + axis.labels(h);
  prepareChart(svg);
};

const share = (r, v) => (r.counts.get(v) ?? 0) / r.n;
const legendKey = (e) => e.target.closest?.('button')?.dataset.k;

/**
 * The share of games at each throw count, one thin line per solver. A line picked from the legend shows its
 * solver's shape at each point.
 *
 * @param {SVGElement} svg  The chart.
 * @param {Object[]}   rows {name, color, n, counts}, in legend order.
 * @param {Function}   prepareChart Makes the marks keyboard reachable.
 */
const shares = (svg, rows, prepareChart) => {
  const h = 240;
  const L = 44;
  const R = 6;
  const T = 10;
  const Bm = 28;
  const w = frame(svg, h);
  const keys = rows.flatMap((r) => [...r.counts.keys()]);
  const lo = Math.min(...keys);
  const hi = Math.max(...keys);
  const top = Math.max(...rows.flatMap((r) => [...r.counts.keys()].map((v) => share(r, v))));
  const ticks = niceTicks(0, top, 4);
  const y = (v) => T + (h - T - Bm) * (1 - v / ticks.hi);
  const slot = (w - L - R) / (hi - lo + 1);
  const x = (v) => L + slot * (v - lo + 0.5);
  let g = ticks.ticks
    .map(
      (t) =>
        `<line class="grid" x1="${L}" x2="${w - R}" y1="${y(t)}" y2="${y(t)}"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end">${Math.round(t * 100)}%</text>`,
    )
    .join('');
  for (let v = lo; v <= hi; v++) {
    const tip = `${v} throws\n` + rows.map((r) => `${pct(r.counts.get(v) ?? 0, r.n)} ${r.name}`).join('\n');
    g += band(L + slot * (v - lo), T, slot, h - T - Bm, tip);
  }
  for (const r of rows.toReversed()) {
    const pts = [];
    const marks = [];
    for (let v = lo; v <= hi; v++) {
      pts.push(`${x(v)},${y(share(r, v))}`);
      marks.push(solverMark(r.name, x(v), y(share(r, v)), 4, 'class="dot"'));
    }
    g +=
      `<polyline class="s" data-k="${esc(r.name)}" stroke="${r.color}" points="${pts.join(' ')}"/>` +
      `<g class="pts" data-k="${esc(r.name)}">${marks.join('')}</g>`;
  }
  const step = slot < 14 ? 5 : 2;
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step)
    g += `<text x="${x(v)}" y="${h - 8}" text-anchor="middle">${v}</text>`;
  svg.innerHTML = g;
  prepareChart(svg);
};

/**
 * A legend whose entries pick out one line: hover or focus to see it, press to keep it.
 *
 * @param {HTMLElement} el  The legend element.
 * @param {SVGElement}  svg The chart whose lines carry data-k.
 *
 * @return {Function} Fills the legend: (items) with {key, label}, the key being the solver.
 */
const pickLegend = (el, svg) => {
  let kept = null;
  const show = (k) => {
    el.classList.toggle('dim', k != null);
    svg.classList.toggle('dim', k != null);
    for (const b of el.querySelectorAll('button')) {
      b.classList.toggle('on', b.dataset.k === k);
      b.setAttribute('aria-pressed', String(b.dataset.k === kept));
    }
    for (const line of svg.querySelectorAll('polyline.s, g.pts')) {
      line.classList.toggle('on', line.dataset.k === k);
      if (line.dataset.k === k) line.parentNode.append(line);
    }
  };
  el.addEventListener('pointerover', (e) => legendKey(e) && show(legendKey(e)));
  el.addEventListener('pointerleave', () => show(kept));
  el.addEventListener('focusin', (e) => legendKey(e) && show(legendKey(e)));
  el.addEventListener('focusout', () => show(kept));
  el.addEventListener('click', (e) => {
    const k = legendKey(e);
    if (!k) return;
    kept = kept === k ? null : k;
    show(kept ?? k);
  });
  return (items) => {
    if (!items.some((it) => it.key === kept)) kept = null;
    el.innerHTML = items
      .map(
        (it) =>
          `<button type="button" data-k="${esc(it.key)}" aria-pressed="false">${solverIcon(it.key)}${esc(it.label)}</button>`,
      )
      .join('');
    show(kept);
  };
};

/**
 * How many throws the second solver saved on each game, clamped at ±12.
 */
const savings = (svg, res, A, B, prepareChart) => {
  const h = 190;
  const L = 6;
  const R = 6;
  const T = 10;
  const Bm = 28;
  const M = 12;
  const w = frame(svg, h);
  const cnt = Array.from({ length: 2 * M + 1 }, () => 0);
  for (const v of res.saved) cnt[Math.max(-M, Math.min(M, v)) + M]++;
  const top = Math.max(...cnt, 1);
  const slot = (w - L - R) / cnt.length;
  const bw = Math.min(24, slot - 2);
  const y = (v) => T + (h - T - Bm) * (1 - v / top);
  let g = `<line class="grid" x1="${L}" x2="${w - R}" y1="${y(0)}" y2="${y(0)}"/>`;
  cnt.forEach((c, i) => {
    const v = i - M;
    const fill = v > 0 ? B.color : v < 0 ? A.color : 'var(--grey)';
    const what =
      v === 0
        ? 'tied'
        : `${B.name} ${v > 0 ? 'saved' : 'needed'} ${Math.abs(v)}${Math.abs(v) === M ? ' or more' : ''}${v < 0 ? ' extra' : ''} throw${Math.abs(v) === 1 ? '' : 's'}`;
    g += band(L + slot * i, T, slot, h - T - Bm, `${fmt(c)} game${c === 1 ? '' : 's'} (${pct(c, res.n)}): ${what}`);
    g += column(L + slot * (i + 0.5) - bw / 2, y(c), bw, y(0), fill);
    if (v % 4 === 0)
      g += `<text x="${L + slot * (i + 0.5)}" y="${h - 8}" text-anchor="middle">${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}</text>`;
  });
  svg.innerHTML = g;
  prepareChart(svg);
};

/**
 * The calibration chart: each solver's average predicted chance against the observed hit rate.
 */
const drawCal = ({ D, prepareChart }) => {
  const svg = $('cal');
  // Taller on wide screens, so the diagonal is closer to 45 degrees and gaps from it are easier to see.
  const h = Math.round(Math.min(440, Math.max(280, (svg.clientWidth || 500) * 0.5)));
  const L = 44;
  const R = 24;
  const T = 10;
  const Bm = 40;
  const entries = Object.entries(D.calibration);
  if (!entries.some(([, rows]) => rows.some((r) => r[1] >= 50))) {
    $('calKey').innerHTML = '';
    return empty(svg, h, 'Not enough throws yet');
  }
  const w = frame(svg, h);
  const x = (v) => L + (w - L - R) * v;
  const y = (v) => T + (h - T - Bm) * (1 - v);
  let g = [0, 0.25, 0.5, 0.75, 1]
    .map(
      (v) =>
        `<line class="grid" x1="${L}" x2="${x(1)}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v * 100}%</text><text x="${x(v)}" y="${h - 22}" text-anchor="middle">${v * 100}%</text>`,
    )
    .join('');
  g += `<line class="ref" x1="${x(0)}" y1="${y(0)}" x2="${x(1)}" y2="${y(1)}"/><text x="${x(0.14) + 10}" y="${y(0.14) + 16}">Perfect match</text><text x="${x(0.5)}" y="${h - 2}" text-anchor="middle">Chance the solver gave</text>`;
  const max = Math.max(...entries.flatMap(([, rows]) => rows.map((r) => r[1])));
  const rows = [];
  const shown = [];
  for (const [name, list] of entries) {
    const c = solverColor(name);
    const pts = list.filter((r) => r[1] >= 50).map((r) => [r[4], r[2] / r[1], r[1]]);
    if (!pts.length) continue;
    shown.push({ label: name, solver: name });
    g += `<polyline fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round" points="${pts.map((p) => `${x(p[0])},${y(p[1])}`).join(' ')}"/>`;
    for (const p of pts) {
      const tip = `${(p[1] * 100).toFixed(1)}% of ${fmt(p[2])} throws hit\n${name} predicted ${pct(p[0], 1)} on average`;
      g += solverMark(
        name,
        x(p[0]),
        y(p[1]),
        3 + 6 * Math.sqrt(p[2] / max),
        `class="dot" fill-opacity=".8" data-tip="${esc(tip)}"`,
      );
      rows.push([{ solver: name, text: name }, pct(p[0], 1), pct(p[1], 1), fmt(p[2])]);
    }
  }
  svg.innerHTML = g;
  legend($('calKey'), shown);
  table('calTable', ['Solver', 'Predicted', 'Hit rate', 'Throws'], rows);
  prepareChart(svg);
};

/**
 * Set up the same-board replay charts.
 *
 * @param {Object} ctx {D, shortDay, prepareChart}.
 *
 * @return {Function} Redraws them, for a resize or a return to the page.
 */
const createReplays = (ctx) => {
  const { D, shortDay, prepareChart } = ctx;
  const R = D.replay;
  const A = R.solvers;
  const shown = publicColumns(R);
  let ai = Math.max(0, A.indexOf(A.includes('generator-1-plan') ? 'generator-1-plan' : 'beta-1'));
  let bi = Math.max(0, A.indexOf('prior-1'));
  if (ai === bi && shown.length > 1) ai = shown.find((i) => i !== bi);
  $('sdA').innerHTML = $('sdB').innerHTML = shown.map((i) => `<option value="${i}">${esc(A[i])}</option>`).join('');
  const dayRange = (r) => {
    const a = shortDay(R.days[r.first]);
    const b = shortDay(R.days[r.last]);
    return a === b ? a : `${a} to ${b}`;
  };
  const side = (i) => ({ name: A[i], color: solverColor(A[i]) });
  const distKey = pickLegend($('sdDistKey'), $('sdDist'));
  // Each picker shows the chosen solver's icon in front, since a select's options can't.
  for (const id of ['sdA', 'sdB']) {
    if ($(id + 'Icon')) continue;
    const wrap = document.createElement('span');
    wrap.className = 'pickWrap';
    wrap.innerHTML = `<span id="${id}Icon"></span>`;
    $(id).before(wrap);
    wrap.append($(id));
  }

  const means = () => {
    // Compare on the games every solver played, or on all of them until there are some.
    const shared = replayMeans(R, shown).rows;
    const rows = shared.length ? shared : replayAllDays(R, shown);
    $('sdDistWrap').hidden = !rows.length;
    if (!rows.length) {
      $('sdMeansTable').innerHTML = '';
      return empty($('sdMeans'), 120, 'No games have been replayed yet');
    }
    dotPlot(
      $('sdMeans'),
      rows.map((r) => ({
        solver: r.name,
        label: r.name,
        mean: r.mean,
        lo: r.lo,
        hi: r.hi,
        tip: `${r.name}: ${r.mean.toFixed(2)} throws on average\n95% interval ${r.lo.toFixed(2)} to ${r.hi.toFixed(2)}\n${fmt(r.n)} games, ${dayRange(r)}`,
      })),
      prepareChart,
    );
    table(
      'sdMeansTable',
      ['Solver', 'Average throws', '95% low', '95% high', 'Games', 'Days'],
      rows.map((r) => [
        { solver: r.name, text: r.name },
        r.mean.toFixed(2),
        r.lo.toFixed(2),
        r.hi.toFixed(2),
        fmt(r.n),
        dayRange(r),
      ]),
    );
    const lines = rows.map((r) => ({ ...r, color: solverColor(r.name) }));
    shares($('sdDist'), lines, prepareChart);
    distKey(lines.map((r) => ({ key: r.name, label: r.name })));
    const keys = rows.flatMap((r) => [...r.counts.keys()]);
    const out = [];
    for (let v = Math.min(...keys); v <= Math.max(...keys); v++)
      out.push([String(v), ...rows.map((r) => pct(r.counts.get(v) ?? 0, r.n))]);
    table('sdDistTable', ['Throws', ...rows.map((r) => ({ solver: r.name, text: r.name }))], out);
  };

  const h2h = () => {
    $('sdAIcon').innerHTML = solverIcon(A[ai], 14);
    $('sdBIcon').innerHTML = solverIcon(A[bi], 14);
    const pair = $('sdPair');
    if (ai === bi) {
      $('sdH2H').innerHTML = '<p class="note">Pick two different solvers.</p>';
      pair.hidden = true;
      return;
    }
    const res = headToHead(R.games, ai, bi);
    pair.hidden = !res.n;
    if (!res.n) {
      $('sdH2H').innerHTML = '<p class="note">These two solvers haven’t played the same games yet.</p>';
      return;
    }
    const a = side(ai);
    const b = side(bi);
    const m = res.savedMean;
    const gap = Math.abs(m.mean).toFixed(2);
    const ahead = m.mean > 0 ? b : a;
    const won = (solver, n) => `${named(solver.name)} won ${pct(n, res.n, 0)}`;
    $('sdH2H').innerHTML =
      `<p>${won(a, res.aWins)} of ${fmt(res.n)} game${res.n === 1 ? '' : 's'}, ${won(b, res.bWins)} and ${pct(res.ties, res.n, 0)} were ties. ` +
      (gap === '0.00'
        ? 'They average the same number of throws'
        : `${named(ahead.name)} needs ${gap} fewer throws on average`) +
      `, give or take ${m.half.toFixed(2)}.</p>`;
    $('sdDiffNote').textContent = `How many throws ${b.name} saved in each game.`;
    savings($('sdDiff'), res, a, b, prepareChart);
  };

  const draw = () => {
    const ready = R.games.length && A.length;
    $('nightly').hidden = !ready;
    $('sdNote').hidden = Boolean(ready);
    if (!ready) return;
    $('sdA').value = ai;
    $('sdB').value = bi;
    means();
    h2h();
  };

  $('sdA').addEventListener('change', (e) => {
    ai = +e.target.value;
    h2h();
  });
  $('sdB').addEventListener('change', (e) => {
    bi = +e.target.value;
    h2h();
  });
  draw();
  return draw;
};

/**
 * Draw the live-board charts for the boards in the current filter.
 *
 * @param {Object}   ctx    {D, shortDay, prepareChart, type}.
 * @param {Object[]} boards The filtered boards.
 */
const drawLive = (ctx, boards) => {
  const { D, shortDay, prepareChart, type } = ctx;
  const name = (a) => (a === 'other' ? 'Other' : a >= 0 ? D.solvers[a] : 'Unknown');
  // The name that picks a solver's color and shape. Other and Unknown share the grey fallback.
  const who = (a) => (a === 'other' || a < 0 ? 'other' : D.solvers[a]);
  const color = (a) => solverColor(who(a));
  const nameCell = (a) => ({ solver: who(a), text: name(a) });
  const last = lastWholeDay(D.days, D.today);
  const day = (d) => shortDay(D.days[d]);

  const live = liveMeans(boards, last, MIN_LIVE);
  $('liveMeansNote').hidden = !live.length;
  if (live.length) {
    dotPlot(
      $('liveMeans'),
      live.map((r) => ({
        solver: who(r.a),
        label: name(r.a),
        mean: r.all.mean,
        lo: r.all.lo,
        hi: r.all.hi,
        tip: `${name(r.a)}: ${r.all.mean.toFixed(2)} throws on average\n95% interval ${r.all.lo.toFixed(2)} to ${r.all.hi.toFixed(2)}\n${fmt(r.all.n)} finished boards`,
      })),
      prepareChart,
    );
  } else empty($('liveMeans'), 120, `No solver has ${MIN_LIVE} finished boards here`);
  table(
    'liveMeansTable',
    ['Solver', 'Average throws', '95% low', '95% high', 'Finished boards'],
    live.map((r) => [nameCell(r.a), r.all.mean.toFixed(2), r.all.lo.toFixed(2), r.all.hi.toFixed(2), fmt(r.all.n)]),
  );

  const pairs = live.filter((r) => r.regular && r.deluxe);
  $('liveTypes').hidden = type !== 'all';
  if (type === 'all') {
    if (pairs.length) {
      dumbbell(
        $('liveDumbbell'),
        pairs.map((r) => {
          const diff = r.deluxe.mean - r.regular.mean;
          return {
            solver: who(r.a),
            label: name(r.a),
            regular: r.regular,
            deluxe: r.deluxe,
            tip:
              `${name(r.a)}: ${Math.abs(diff).toFixed(2)} ${diff >= 0 ? 'more' : 'fewer'} throws on Deluxe\n` +
              `${r.regular.mean.toFixed(2)} Regular (${fmt(r.regular.n)} boards)\n` +
              `${r.deluxe.mean.toFixed(2)} Deluxe (${fmt(r.deluxe.n)} boards)`,
          };
        }),
        prepareChart,
      );
    } else empty($('liveDumbbell'), 120, `No solver has ${MIN_LIVE} finished boards of each type yet`);
    legend($('liveTypesKey'), [
      { label: 'Regular (outline)', icon: fillKey(false) },
      { label: 'Deluxe (filled)', icon: fillKey(true) },
    ]);
    table(
      'liveTypesTable',
      ['Solver', 'Regular', 'Regular boards', 'Deluxe', 'Deluxe boards', 'Difference'],
      pairs.map((r) => [
        nameCell(r.a),
        r.regular.mean.toFixed(2),
        fmt(r.regular.n),
        r.deluxe.mean.toFixed(2),
        fmt(r.deluxe.n),
        signed(r.deluxe.mean - r.regular.mean),
      ]),
    );
  }

  const main = mainSolvers(boards, 0.01, 7);
  const data = perDay(boards, main, last, MIN_DAY);
  const opts = { name, color, who, day };
  if (data.days.length) {
    legend(
      $('liveDaysKey'),
      data.keys.map((k) => ({ label: name(k), solver: who(k) })),
    );
    stacked($('liveDays'), data, opts, prepareChart);
  } else {
    $('liveDaysKey').innerHTML = '';
    empty($('liveDays'), 120, 'No boards here yet');
  }
  table(
    'liveDaysTable',
    ['Day', ...data.keys.map(nameCell), 'Total'],
    data.days.map((d) => {
      const cells = data.keys.map((k) => data.counts.get(k).get(d) ?? 0);
      return [day(d), ...cells.map((v) => fmt(v)), fmt(cells.reduce((s, v) => s + v, 0))];
    }),
  );

  const series = main.filter((k) => data.days.some((d) => data.means.get(k).get(d)));
  if (series.length) {
    legend(
      $('liveTrendKey'),
      series.map((k) => ({ label: name(k), solver: who(k) })),
    );
    dayLines($('liveTrend'), data, series, opts, prepareChart);
  } else {
    $('liveTrendKey').innerHTML = '';
    empty($('liveTrend'), 120, `No solver finished ${MIN_DAY} boards on any day here`);
  }
  table(
    'liveTrendTable',
    ['Day', ...series.map(nameCell)],
    data.days.map((d) => [
      day(d),
      ...series.map((k) => {
        const m = data.means.get(k).get(d);
        return m ? `${m.mean.toFixed(2)} (${fmt(m.n)})` : '–';
      }),
    ]),
  );
};

/**
 * Draw the hit rate by throw number. A bar opens that throw on the Throws map.
 *
 * @param {Object} ctx {D, prepareChart, type}.
 */
const drawByThrow = ({ D, prepareChart, type }) => {
  const svg = $('byThrow');
  const h = 240;
  const L = 40;
  const T = 10;
  const Bm = 28;
  const longest = Math.max(...D.order.map((list) => list.length));
  const byThrow = Array.from({ length: longest }, (_, i) => nthThrow(D.order, type, i + 1).map(sum));
  const n = byThrow.map(([thrown]) => thrown);
  const k = byThrow.map(([, hit]) => hit);
  const end = n.findLastIndex((v) => v >= 20);
  if (end < 0) return empty(svg, h, 'Not enough throws here yet');
  const w = frame(svg, h);
  const cnt = end + 1;
  const bw = (w - L - 8) / cnt;
  const bar = Math.max(1, Math.min(24, bw - 2));
  const y = (v) => T + (h - T - Bm) * (1 - v);
  let g = [0, 0.25, 0.5, 0.75, 1]
    .map(
      (v) =>
        `<line class="grid" x1="${L}" x2="${w - 8}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v * 100}%</text>`,
    )
    .join('');
  for (let i = 0; i < cnt; i++) {
    if (!n[i]) continue;
    const v = k[i] / n[i];
    const x = L + (i + 0.5) * bw - bar / 2;
    const r = Math.min(4, bar / 2);
    // The column is the hit target, so short bars are as easy to pick as tall ones.
    g += `<rect class="col" x="${L + i * bw}" y="${T}" width="${bw}" height="${y(0) - T}" data-throw="${i + 1}" data-tip="Throw ${i + 1}: ${pct(k[i], n[i])} of ${fmt(n[i])} hit"/><path d="M${x},${y(0)}V${y(v) + r}Q${x},${y(v)} ${x + r},${y(v)}H${x + bar - r}Q${x + bar},${y(v)} ${x + bar},${y(v) + r}V${y(0)}Z" fill="var(--holly)" opacity="${n[i] < 200 ? 0.35 : 0.9}"/>`;
  }
  const step = cnt > 40 ? 10 : 5;
  for (let i = step; i <= cnt; i += step)
    g += `<text x="${L + (i - 0.5) * bw}" y="${h - 8}" text-anchor="middle">${i}</text>`;
  svg.innerHTML = g;
  prepareChart(svg);
};

export { createReplays, drawByThrow, drawCal, drawLive };
