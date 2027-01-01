const tiles = 66;
const coordinate = (i) => String.fromCharCode(65 + Math.floor(i / 11)) + ((i % 11) + 1);

function unpack(data) {
  const gaps = new Set(data.gaps);
  return data.boards.map(([d, u, complete, s, t, r, l, a], i) => ({
    d,
    u,
    s,
    t,
    r,
    l,
    a,
    gap: gaps.has(i),
    finished: data.laterFinishes?.[i],
    c: Boolean(complete && !gaps.has(i)),
  }));
}

const median = (sorted) => {
  const n = sorted.length;
  return n ? (sorted[Math.floor((n - 1) / 2)] + sorted[Math.floor(n / 2)]) / 2 : null;
};

// Throws and hits by tile for one throw number, from the summary's Regular and Deluxe lists.
function nthThrow([regular, deluxe], type, n) {
  const lists = type === 'all' ? [regular, deluxe] : [type === 'regular' ? regular : deluxe];
  const nth = lists.map((list) => list[n - 1]).filter(Boolean);
  return [0, 1].map((k) => Array.from({ length: tiles }, (_, i) => nth.reduce((sum, t) => sum + t[k][i], 0)));
}

// A tile needs 30 throws to get a hit rate.
const hitRates = (counts, hits) => hits.map((n, i) => (counts[i] >= 30 ? n / counts[i] : NaN));

function highlights(boards) {
  let fastest, streak, drought;
  for (const b of boards) {
    if (!b.c || !b.l || !b.t.length) continue;
    if (!fastest || b.t.length < fastest.length) fastest = { board: b, length: b.t.length, start: 0 };
    let run = 0;
    for (let i = 0; i < b.r.length; i++) {
      const miss = b.r[i] === 'm';
      run = i && (b.r[i - 1] === 'm') === miss ? run + 1 : 1;
      if (run > ((miss ? drought : streak)?.length ?? 0)) {
        const record = { board: b, length: run, start: i + 1 - run };
        if (miss) drought = record;
        else streak = record;
      }
    }
  }
  return { fastest, streak, drought };
}

// Sequential stops for the heatmap, low to high: white ice to deep water in light mode, and the other
// way around in dark. Each step is darker than the last in light and brighter in dark.
const palettes = {
  light: ['#ffffff', '#e0f1fb', '#b5dcf2', '#82bfe2', '#519dcd', '#2c7ab1', '#185a90', '#0d3b68'],
  dark: ['#1e2f40', '#23435f', '#275a82', '#3175a6', '#4892c5', '#70b1dc', '#a3d1ee', '#e2f4ff'],
};
function dark() {
  const theme = globalThis.document?.documentElement.dataset.theme;
  return (
    theme === 'dark' || (theme !== 'light' && Boolean(globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches))
  );
}
const palette = () => palettes[dark() ? 'dark' : 'light'];

const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
// Mix evenly spaced stops in sRGB, the way color-mix(in srgb) does.
function ramp(stops, fraction) {
  const position = Math.max(0, Math.min(1, fraction)) * (stops.length - 1);
  const i = Math.min(Math.floor(position), stops.length - 2);
  const [a, b] = [stops[i], stops[i + 1]].map((c) => (typeof c === 'string' ? rgbOf(c) : c));
  return a.map((v, k) => Math.round(v + (b[k] - v) * (position - i)));
}
const css = (rgb) => `rgb(${rgb.join(' ')})`;

// Label color for a tile: white or dark text, whichever contrasts more. Both clear 4.5:1 on any fill.
function inkOn(rgb) {
  const [r, g, b] = rgb.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  if (1.05 / (l + 0.05) >= (l + 0.05) / 0.05) return '#ffffff';
  return (l + 0.05) / 0.0656 >= 4.5 ? '#1c232c' : '#000000';
}

const middle = (values) => median(values.toSorted((a, b) => a - b));

// Each board contributes one first and one final hit per shape, regardless
// of how many individual tiles make up its footprint.
function shapeTiming(boards, idx) {
  const samples = new Map();
  for (const b of boards) {
    const spans = new Map();
    for (let j = 0; j < b.t.length; j++) {
      const key = b.l[idx[b.t[j]]];
      if (key === '.') continue;
      if (!spans.has(key)) spans.set(key, [j + 1, j + 1]);
      else spans.get(key)[1] = j + 1;
    }
    for (const [key, [first, last]] of spans) {
      if (!samples.has(key)) samples.set(key, { first: [], last: [] });
      const group = samples.get(key);
      group.first.push(first);
      group.last.push(last);
    }
  }
  return Array.from(samples, ([key, s]) => ({
    key,
    n: s.first.length,
    first: middle(s.first),
    last: middle(s.last),
  })).toSorted((a, b) => a.last - b.last || a.first - b.first);
}

export { unpack, hitRates, nthThrow, highlights, palette, dark, ramp, rgbOf, css, inkOn, coordinate, shapeTiming };
