import { coordinate } from './stats.js';
import { count as plural, fmt } from './text.js';
import { tileGrid } from './tile-grid.js';

// Every recorded throw as one dot on a single 11×6 board, with a time-lapse by throw number.
const TILES = 66;
// How long a new dot takes to fade in, in ms.
const FADE = 450;
// How long each throw number's dots take to land, in ms: slow for the opening throws, then easing into a
// steady pace.
const beat = (n) => 170 + 650 * Math.exp((1 - n) / 2.5);
const EDGE = 10;

const $ = (id) => document.getElementById(id);
const pct = (a, b) => (b ? Math.round((100 * a) / b) + '%' : '–');

/**
 * Count every throw by tile and throw number, and list them as dots in time-lapse order.
 *
 * All first throws land, then all second throws, and so on. Boards with gaps in their history
 * count toward each tile's throws and hits, but their throw numbers aren't known, so they join the
 * dots last and stay out of the throw-number counts.
 *
 * @param {Object[]} boards Unpacked boards.
 * @param {Object} idx Tile index for each tile letter.
 * @return {Object} Per tile: `throws`, `hits`, and `byThrow`/`hitsByThrow` at
 * `tile * (len + 1) + n`. The dots: `tile`, `hit` and `rank` (how many dots that tile already
 * had), with throw number n's dots from `start[n]` to `start[n + 1]` and gap boards' from
 * `start[len + 1]`.
 */
export function tally(boards, idx) {
  let len = 1;
  let total = 0;
  for (const b of boards) {
    total += b.t.length;
    if (!b.gap) len = Math.max(len, b.t.length);
  }
  const span = len + 1;
  const throws = new Uint32Array(TILES);
  const hits = new Uint32Array(TILES);
  const byThrow = new Uint32Array(TILES * span);
  const hitsByThrow = new Uint32Array(TILES * span);
  const start = new Uint32Array(len + 3);
  for (const b of boards) {
    if (b.gap) start[len + 2] += b.t.length;
    else for (let j = 0; j < b.t.length; j++) start[j + 2]++;
  }
  for (let n = 1; n < start.length; n++) start[n] += start[n - 1];
  const tile = new Uint8Array(total);
  const hit = new Uint8Array(total);
  const rank = new Uint32Array(total);
  const next = start.slice();
  for (const b of boards) {
    for (let j = 0; j < b.t.length; j++) {
      const i = idx[b.t[j]];
      const h = b.r[j] === 'm' ? 0 : 1;
      throws[i]++;
      hits[i] += h;
      const n = b.gap ? len + 1 : j + 1;
      if (!b.gap) {
        byThrow[i * span + n]++;
        hitsByThrow[i * span + n] += h;
      }
      const d = next[n]++;
      tile[d] = i;
      hit[d] = h;
    }
  }
  const seen = new Uint32Array(TILES);
  for (let d = 0; d < total; d++) rank[d] = seen[tile[d]]++;
  return { len, total, throws, hits, byThrow, hitsByThrow, start, tile, hit, rank };
}

/** The median throw number at a tile, from its counts by throw number, or null with none. */
export function medianThrow(data, i) {
  const span = data.len + 1;
  const counts = data.byThrow.subarray(i * span, i * span + span);
  const n = counts.reduce((a, b) => a + b, 0);
  if (!n) return null;
  const at = (k) => {
    let seen = 0;
    for (let v = 1; v < span; v++) if ((seen += counts[v]) > k) return v;
    return span - 1;
  };
  return (at(Math.floor((n - 1) / 2)) + at(Math.floor(n / 2))) / 2;
}

/** How many dots are on the board at throw number `n`: everything from the last throw on. */
export const landed = (data, n) => (n >= data.len ? data.total : data.start[n + 1]);

/** A random finished game that threw at tile `i`, and the throw that did. */
export function pickGame(games, letter, rand = Math.random) {
  const found = games.filter((b) => b.t.includes(letter));
  if (!found.length) return null;
  const board = found[Math.floor(rand() * found.length)];
  return { board, at: board.t.indexOf(letter) + 1 };
}

// Cells of a tile in the order dots fill them. Any prefix spreads evenly over the tile, so a
// tile with few throws gets a light sprinkle and a busy one fills in. The key is the R2 dither
// mask with a little hash noise so sparse tiles don't show a lattice.
const orders = new Map();
export function cellOrder(w, h) {
  const id = w + 'x' + h;
  if (orders.has(id)) return orders.get(id);
  const keys = new Float64Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263);
      v = Math.imul(v ^ (v >>> 13), 1274126177);
      const noise = ((v ^ (v >>> 16)) >>> 0) / 4294967296;
      keys[y * w + x] = (x * 0.7548776662 + y * 0.569840291 + 0.5 * noise) % 1;
    }
  }
  const order = Uint32Array.from(keys.keys()).toSorted((a, b) => keys[a] - keys[b]);
  orders.set(id, order);
  return order;
}

// ImageData is RGBA in memory, so a little-endian Uint32 holds ABGR.
const pack = (r, g, b) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
// How strongly a cell with n dots shows. When the busiest tile has several dots per cell, each
// dot is fainter, so that tile only just fills and quieter tiles still look lighter.
const strengths = (layers) => {
  const one = Math.min(0.85, 1 - 0.12 ** (1 / Math.max(1, layers)));
  return Float32Array.from({ length: 256 }, (_, n) => 1 - (1 - one) ** n);
};

export function createThrows({ boards, idx, letters, reduced, open }) {
  const section = $('watch');
  const grid = $('dotBoard');
  // The dots, and above them the colors that cells just had, fading out.
  const [canvas, over] = [0, 0].map(() => {
    const el = document.createElement('canvas');
    el.setAttribute('aria-hidden', 'true');
    return el;
  });
  const ctx = canvas.getContext('2d');
  const overCtx = over.getContext('2d');
  const slider = $('dotLapse');
  const play = $('dotPlay');
  let data;
  let games = [];
  let tiles = [];
  let colors;
  let current = 0;
  // The time-lapse: the throw number shown, the dots drawn, and the batches of dots still fading in.
  let step = 1;
  let cursor = 0;
  let fresh = [];
  let timer = 0;
  let settling = 0;
  let started = false;
  // Layout in device pixels: each cell's top-left pixel and size, and the per-cell tallies.
  let size = 1;
  let perTile = 1;
  let strength;
  let cellPixel;
  let dotCell;
  let before;
  let count;
  let hitCount;
  let image;
  let pixels;
  let base;
  let overImage;
  let overPixels;
  let width = 0;

  // Read the theme's colors through the cascade.
  const probe = document.createElement('i');
  probe.hidden = true;
  section.append(probe);
  const swatch = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgb = (name) => {
    probe.style.color = `var(${name})`;
    swatch.clearRect(0, 0, 1, 1);
    swatch.fillStyle = '#000';
    swatch.fillStyle = getComputedStyle(probe).color;
    swatch.fillRect(0, 0, 1, 1);
    return Array.from(swatch.getImageData(0, 0, 1, 1).data.subarray(0, 3));
  };
  const readColors = () => {
    const [tile, hit, miss] = ['--dot-tile', '--dot-hit', '--dot-miss'].map(rgb);
    colors = { tile, hit, miss, css: getComputedStyle(probe).getPropertyValue('--dot-tile') };
  };

  // A cell's color from its dots and hits. Most cells hold only a few dots, so those are cached.
  const mixed = (n, h) => {
    const f = h / n;
    const s = strength[n > 255 ? 255 : n];
    const { tile, hit, miss } = colors;
    return pack(
      tile[0] + (miss[0] + (hit[0] - miss[0]) * f - tile[0]) * s,
      tile[1] + (miss[1] + (hit[1] - miss[1]) * f - tile[1]) * s,
      tile[2] + (miss[2] + (hit[2] - miss[2]) * f - tile[2]) * s,
    );
  };
  let cached;
  const paint = (c) => {
    const n = count[c];
    const value = n < 16 ? cached[n * 16 + hitCount[c]] : mixed(n, hitCount[c]);
    const p = cellPixel[c];
    if (size === 1) pixels[p] = value;
    else for (let y = 0; y < size; y++) pixels.fill(value, p + y * width, p + y * width + size);
  };

  // Draw the dots before `end`, adding to what's there when it can and starting over when not.
  function drawTo(end) {
    if (end < cursor) {
      count.fill(0);
      hitCount.fill(0);
      pixels.set(base);
      cursor = 0;
    }
    for (let d = cursor; d < end; d++) {
      const c = dotCell[d];
      before[d] = pixels[cellPixel[c]];
      count[c]++;
      hitCount[c] += data.hit[d];
    }
    // A big jump repaints every cell once instead of once per dot.
    if (end - cursor > count.length / 4) {
      for (let c = 0; c < count.length; c++) if (count[c]) paint(c);
    } else {
      for (let d = cursor; d < end; d++) paint(dotCell[d]);
    }
    cursor = end;
    ctx.putImageData(image, 0, 0);
  }

  // Ease new dots in by covering each with the color its cell had before and fading that out. Dots
  // popping in at full strength read as flicker, with thousands landing a second.
  function drawFresh(now) {
    fresh = fresh.filter((batch) => now - batch.at < FADE);
    overPixels.fill(0);
    for (const { from, to, at } of fresh) {
      const alpha = Math.round(255 * (1 - (now - at) / FADE)) << 24;
      for (let d = from; d < to; d++) {
        const value = (alpha | (before[d] & 0xffffff)) >>> 0;
        const p = cellPixel[dotCell[d]];
        if (size === 1) overPixels[p] = value;
        else for (let y = 0; y < size; y++) overPixels.fill(value, p + y * width, p + y * width + size);
      }
    }
    overCtx.putImageData(overImage, 0, 0);
  }

  // Finish the fade after a pause.
  function settle(now) {
    drawFresh(now);
    settling = fresh.length ? requestAnimationFrame(settle) : 0;
  }
  function clearFresh() {
    cancelAnimationFrame(settling);
    fresh = [];
    drawFresh(0);
  }

  // Size the canvas to the tile buttons, draw the empty tiles, and work out where each dot goes.
  function layout() {
    const dpr = devicePixelRatio || 1;
    const box = grid.getBoundingClientRect();
    const first = tiles[0].getBoundingClientRect();
    const last = tiles.at(-1).getBoundingClientRect();
    const left = first.left - box.left;
    const top = first.top - box.top;
    width = Math.round((last.right - first.left) * dpr);
    const height = Math.round((last.bottom - first.top) * dpr);
    for (const el of [canvas, over]) {
      Object.assign(el.style, {
        left: left + 'px',
        top: top + 'px',
        width: last.right - first.left + 'px',
        height: last.bottom - first.top + 'px',
      });
      el.width = width;
      el.height = height;
    }
    overImage = new ImageData(width, height);
    overPixels = new Uint32Array(overImage.data.buffer);
    const rects = tiles.map((el) => {
      const r = el.getBoundingClientRect();
      const x = Math.round((r.left - first.left) * dpr);
      const y = Math.round((r.top - first.top) * dpr);
      return { x, y, w: Math.round((r.right - first.left) * dpr) - x, h: Math.round((r.bottom - first.top) * dpr) - y };
    });
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = colors.css;
    for (const r of rects) {
      ctx.beginPath();
      ctx.roundRect(r.x, r.y, r.w, r.h, 4 * dpr);
      ctx.fill();
    }
    image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    pixels = new Uint32Array(image.data.buffer);
    base = pixels.slice();
    // One cell per device pixel, or bigger when there's room to spare, inset from the corners.
    const pad = Math.round(3 * dpr);
    const innerW = Math.min(...rects.map((r) => r.w)) - 2 * pad;
    const innerH = Math.min(...rects.map((r) => r.h)) - 2 * pad;
    const most = Math.max(1, ...data.throws);
    size = Math.max(1, Math.floor(Math.sqrt((innerW * innerH) / most)));
    const cw = Math.floor(innerW / size);
    const ch = Math.floor(innerH / size);
    perTile = cw * ch;
    strength = strengths(most / perTile);
    cached = Uint32Array.from({ length: 256 }, (_, k) => (k >> 4 && (k & 15) <= k >> 4 ? mixed(k >> 4, k & 15) : 0));
    const order = cellOrder(cw, ch);
    cellPixel = new Int32Array(TILES * perTile);
    for (const [t, r] of rects.entries()) {
      const x0 = r.x + Math.floor((r.w - cw * size) / 2);
      const y0 = r.y + Math.floor((r.h - ch * size) / 2);
      for (let c = 0; c < perTile; c++)
        cellPixel[t * perTile + c] = (y0 + Math.floor(c / cw) * size) * width + x0 + (c % cw) * size;
    }
    dotCell = new Int32Array(data.total);
    for (let d = 0; d < data.total; d++) dotCell[d] = data.tile[d] * perTile + order[data.rank[d] % perTile];
    before = new Uint32Array(data.total);
    count = new Uint16Array(TILES * perTile);
    hitCount = new Uint16Array(TILES * perTile);
    cursor = 0;
  }

  const atEnd = () => step >= data.len;
  const readout = () => {
    const text = atEnd()
      ? `All ${plural(data.total, 'throw')}`
      : `Throw ${step}, ${fmt(landed(data, step))} thrown so far`;
    $('dotOut').textContent = text;
    slider.value = step;
    slider.setAttribute('aria-valuetext', text);
    $('dotMark').style.visibility = atEnd() ? 'hidden' : '';
    $('dotMark').setAttribute('x', markX(step));
  };

  // Jump straight to throw number n.
  function goTo(n) {
    step = Math.max(1, Math.min(n, data.len));
    drawTo(landed(data, step));
    clearFresh();
    readout();
  }

  function stopPlay() {
    cancelAnimationFrame(timer);
    timer = 0;
    play.textContent = 'Play';
    play.setAttribute('aria-pressed', 'false');
  }
  function startPlay() {
    if (cursor >= data.total) {
      step = 1;
      drawTo(0);
    } else if (cursor >= landed(data, step)) step++;
    clearFresh();
    readout();
    play.textContent = 'Pause';
    play.setAttribute('aria-pressed', 'true');
    let last = performance.now();
    const from = data.start[step];
    let begun = last - (beat(step) * Math.max(0, cursor - from)) / Math.max(1, landed(data, step) - from);
    const frame = (now) => {
      // Skip over any time the page spent in the background.
      if (now - last > 250) begun += now - last;
      last = now;
      const shown = step;
      while (step < data.len && now - begun >= beat(step)) begun += beat(step++);
      const start = data.start[step];
      const part = Math.max(0, Math.min(1, (now - begun) / beat(step)));
      const drawn = cursor;
      drawTo(Math.max(cursor, start + Math.round(part * (landed(data, step) - start))));
      if (cursor > drawn) fresh.push({ from: drawn, to: cursor, at: now });
      drawFresh(now);
      if (step !== shown) readout();
      if (cursor >= data.total && !fresh.length) return stopPlay();
      timer = requestAnimationFrame(frame);
    };
    timer = requestAnimationFrame(frame);
  }
  play.addEventListener('click', () => {
    if (!timer) return startPlay();
    stopPlay();
    settling = requestAnimationFrame(settle);
  });
  let pending = 0;
  slider.addEventListener('input', () => {
    stopPlay();
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(() => goTo(+slider.value));
  });

  // The small chart of when in a game each tile gets thrown at.
  const CHART_W = 280;
  const CHART_H = 64;
  const markX = (n) => (((n - 0.5) * CHART_W) / data.len).toFixed(1);
  function chart(i) {
    const span = data.len + 1;
    let most = 1;
    for (let n = 1; n < span; n++) most = Math.max(most, data.byThrow[i * span + n]);
    const bw = CHART_W / data.len;
    let all = '';
    let hit = '';
    for (let n = 1; n < span; n++) {
      const v = data.byThrow[i * span + n];
      if (!v) continue;
      const h = data.hitsByThrow[i * span + n];
      const x = ((n - 1) * bw + 0.5).toFixed(1);
      const w = Math.max(0.5, bw - 1).toFixed(1);
      const y = (CHART_H * (1 - v / most)).toFixed(1);
      all += `M${x} ${y}h${w}V${CHART_H}h-${w}Z`;
      if (h) hit += `M${x} ${(CHART_H * (1 - h / most)).toFixed(1)}h${w}V${CHART_H}h-${w}Z`;
    }
    $('dotMiss').setAttribute('d', all);
    $('dotHit').setAttribute('d', hit);
  }

  const detail = (i) => {
    const throws = data.throws[i];
    const mid = medianThrow(data, i);
    return {
      throws,
      rate: pct(data.hits[i], throws),
      when:
        i % 11 === EDGE
          ? null
          : mid == null
            ? ''
            : mid <= 1
              ? 'Half of them were first throws.'
              : `Half of them came in the first ${Math.round(mid)} throws.`,
      mid,
    };
  };
  const label = (i) => {
    const { throws, rate, mid } = detail(i);
    if (i % 11 === EDGE)
      return `${coordinate(i)}: ${plural(throws, 'throw')}, all misses, since no shape covers column 11`;
    const when = mid == null ? '' : `, half of them by throw ${Math.round(mid)}`;
    return `${coordinate(i)}: ${plural(throws, 'throw')}, ${rate} hit rate${when}`;
  };

  function select(i) {
    tiles[current]?.classList.remove('on');
    current = i;
    tiles[i].classList.add('on');
    const { throws, rate, when } = detail(i);
    $('dotTile').textContent = coordinate(i);
    $('dotFigs').textContent = `${plural(throws, 'throw')}, and ${rate} of them hit.`;
    $('dotWhen').textContent = when ?? 'Column 11 never has a shape, so every throw here misses.';
    chart(i);
    $('dotGame').disabled = !games.some((b) => b.t.includes(letters[i]));
  }

  $('dotGame').addEventListener('click', () => {
    const found = pickGame(games, letters[current]);
    if (found) open(found.board, found.at);
  });

  function build() {
    const t0 = performance.now();
    data = tally(boards, idx);
    tiles = tileGrid(grid, 'tile');
    grid.append(canvas, over);
    for (const [i, el] of tiles.entries()) {
      el.className = 'dotTile';
      el.setAttribute('aria-label', label(i));
      if (i % 11 === EDGE) el.dataset.edge = '';
    }
    grid.addEventListener('pointerover', (e) => {
      const el = e.target.closest('[data-tile]');
      if (el) select(+el.dataset.tile);
    });
    grid.addEventListener('focusin', (e) => select(+e.target.dataset.tile));
    grid.addEventListener('click', (e) => {
      const el = e.target.closest('[data-tile]');
      if (el) select(+el.dataset.tile);
    });
    slider.max = data.len;
    $('dotLen').textContent = data.len;
    $('dotTable').innerHTML =
      '<thead><tr><th scope="col">Tile</th><th class="n" scope="col">Throws</th><th class="n" scope="col">Hit rate</th><th class="n" scope="col">Median throw number</th></tr></thead><tbody>' +
      tiles
        .map((_, i) => {
          const { throws, rate, mid } = detail(i);
          return `<tr><th scope="row">${coordinate(i)}</th><td class="n">${fmt(throws)}</td><td class="n">${rate}</td><td class="n">${mid == null ? '–' : Math.round(mid)}</td></tr>`;
        })
        .join('') +
      '</tbody>';
    let most = 0;
    for (let i = 0; i < TILES; i++) if (data.throws[i] > data.throws[most]) most = i;
    readColors();
    layout();
    // With motion, the board starts empty and the time-lapse fills it in.
    if (reduced) goTo(data.len);
    else drawTo(0);
    select(most);
    readout();
    section.dataset.ms = Math.round(performance.now() - t0);
  }

  // Redraw at the same throw number after a resize or a scheme change.
  function redraw() {
    if (!data || section.hidden) return;
    const end = cursor;
    readColors();
    layout();
    drawTo(end);
    clearFresh();
  }
  section.addEventListener('themechange', redraw);

  $('toBoard').addEventListener('click', () => grid.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth' }));

  return {
    show(finished) {
      games = finished;
      if (!data) build();
      else redraw();
      if (!started && !reduced) {
        started = true;
        startPlay();
      }
    },
    resize: redraw,
    stop() {
      stopPlay();
      cancelAnimationFrame(pending);
      cancelAnimationFrame(settling);
    },
  };
}
