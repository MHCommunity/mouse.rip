// Whether a finished board's recorded throws match its layout exactly, so it can be replayed and
// counted toward records.
function playable(board, idx) {
  const { c, l, t, r } = board;
  if (!c || l.length !== 66 || !t.length || t.length !== r.length || r.endsWith('m')) return false;
  const seen = new Set();
  let hits = 0;
  for (let i = 0; i < t.length; i++) {
    const tile = idx[t[i]];
    if (tile == null || seen.has(tile) || (r[i] === 'm') !== (l[tile] === '.')) return false;
    seen.add(tile);
    if (r[i] !== 'm') hits++;
  }
  return hits === l.replaceAll('.', '').length;
}

export { playable };
