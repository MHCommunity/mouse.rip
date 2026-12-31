// Preserve the left edge of the bounding box, even for shapes whose
// top-left corner is empty. The signature distinguishes mirror images.
function footprint(tiles) {
  const left = Math.min(...tiles.map((i) => i % 11));
  const top = Math.floor(tiles[0] / 11);
  const width = Math.max(...tiles.map((i) => i % 11)) - left + 1;
  const rows = Array.from({ length: Math.floor(tiles.at(-1) / 11) - top + 1 }, () => Array(width).fill('.'));
  for (const i of tiles) rows[Math.floor(i / 11) - top][(i % 11) - left] = '#';
  return rows.map((row) => row.join('')).join('/');
}

function neighbors(layout, tiles) {
  const adjacent = new Set();
  for (const i of tiles) {
    if (i % 11) adjacent.add(layout[i - 1]);
    if (i % 11 < 10) adjacent.add(layout[i + 1]);
    adjacent.add(layout[i - 11]);
    adjacent.add(layout[i + 11]);
  }
  return adjacent;
}

// Use all known layouts, including those with missing intermediate throws.
// Repeated boards count once per game, no matter how many edges touch.
export function shapeProfile(boards, key) {
  const positions = new Map();
  const pairs = new Map();
  for (const board of boards) {
    const layout = board.l;
    if (layout?.length !== 66 || !layout.includes(key)) continue;
    const tiles = [];
    const others = new Set();
    for (let i = 0; i < layout.length; i++) {
      if (layout[i] === key) tiles.push(i);
      else if (layout[i] !== '.') others.add(layout[i]);
    }
    const id = tiles.join(',');
    if (!positions.has(id)) positions.set(id, { tiles, face: footprint(tiles), n: 0 });
    positions.get(id).n++;
    const adjacent = neighbors(layout, tiles);
    for (const other of others) {
      if (!pairs.has(other)) pairs.set(other, { key: other, together: 0, n: 0 });
      const pair = pairs.get(other);
      pair.n++;
      if (adjacent.has(other)) pair.together++;
    }
  }
  return {
    positions: [...positions.values()].toSorted((a, b) => b.n - a.n),
    pairs: [...pairs.values()].toSorted((a, b) => b.together / b.n - a.together / a.n || b.n - a.n),
  };
}

// The orientation bars show all matches for the pinned tiles. Selecting
// one orientation narrows only the map and the list of exact placements.
export function shapeMap(positions, pins, face) {
  const hits = Array(66).fill(0);
  const faces = new Map();
  const matches = [];
  let total = 0,
    n = 0;
  for (const p of positions) {
    if (!pins.every((i) => p.tiles.includes(i))) continue;
    total += p.n;
    faces.set(p.face, (faces.get(p.face) ?? 0) + p.n);
    if (face && face !== p.face) continue;
    n += p.n;
    matches.push(p);
    for (const i of p.tiles) hits[i] += p.n;
  }
  return { hits, faces, matches, total, n };
}
