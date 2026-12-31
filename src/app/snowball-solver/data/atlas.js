import { shapeMap, shapeProfile } from './shape-stats.js';
import { silhouette } from './silhouette.js';
import { coordinate, css, dark, inkOn, ramp, rgbOf } from './stats.js';
import { count, fmt } from './text.js';
import { tileGrid } from './tile-grid.js';

const $ = (id) => document.getElementById(id);
const percent = (n, d) => ((100 * n) / d).toFixed(1) + '%';
const boardsLabel = (n) => count(n, 'board');
const coords = (tiles) => tiles.map(coordinate).join(', ');

// The coverage map runs from an empty tile to the shape's color, like the heatmap. On the light page
// the top step darkens the color a little so the busiest tiles carry the most weight.
function shapeStops(color) {
  const shape = rgbOf(color);
  if (dark()) return [rgbOf('#1e2f40'), shape];
  return [rgbOf('#ffffff'), shape, shape.map((v, i) => Math.round(v + ([28, 35, 44][i] - v) * 0.32))];
}

function tilePercent(n, total) {
  if (!n) return '';
  if (n === total) return '100%';
  if (n / total < 0.01) return '<1%';
  return Math.min(99, Math.round((100 * n) / total)) + '%';
}

export function createAtlas(boards, keys, shape, timings) {
  const seen = new Set();
  for (const b of boards) if (b.l?.length === 66) for (const key of b.l) seen.add(key);
  const choices = keys.filter((k) => seen.has(k));
  if (!choices.length) return;
  $('atlas').hidden = false;
  const grid = $('shapeBoard');
  const tiles = tileGrid(grid, 'mark');
  let active, profile, map, orientations, face, pins, pos;
  $('shapePicker').innerHTML = choices
    .map((key) => {
      const { name, type, color } = shape(key);
      return `<button data-key="${key}" style="--shape:${color}">${silhouette(type)}${name}</button>`;
    })
    .join('');

  function showFit() {
    const fit = map.matches[pos];
    const length = map.matches.length;
    $('fitTitle').textContent = pos ? `Placement ${pos + 1} of ${length}` : 'Most common placement';
    $('fitNote').textContent = `${boardsLabel(fit.n)}, ${percent(fit.n, map.n)} of matches`;
    $('fitBoard').innerHTML = tiles.map((_, i) => (fit.tiles.includes(i) ? '<i class="lit"></i>' : '<i></i>')).join('');
    $('fitBoard').setAttribute('aria-label', 'Covered tiles ' + coords(fit.tiles));
    $('prevFit').disabled = $('nextFit').disabled = length === 1;
  }

  function tip(i) {
    $('shapeTip').textContent =
      i == null
        ? `${boardsLabel(map.n)}, ${map.matches.length} different ${map.matches.length === 1 ? 'placement' : 'placements'}${pins.length ? ' covering ' + coords(pins) : ''}`
        : `${coordinate(i)}: ${fmt(map.hits[i])} of ${boardsLabel(map.n)} (${percent(map.hits[i], map.n)})`;
  }

  function drawMap() {
    map = shapeMap(profile.positions, pins, face);
    pos = 0;
    $('resetShape').disabled = !pins.length && !face;
    $('allFaces').hidden = !face;
    $('faceNote').textContent =
      orientations.length === 1 ? 'Only one orientation recorded.' : 'Pick one to narrow the map.';
    for (const [i, button] of [...$('faces').children].entries()) {
      const orientation = orientations[i];
      const n = map.faces.get(orientation) ?? 0;
      button.disabled = !n;
      button.setAttribute('aria-pressed', orientation === face);
      button.setAttribute(
        'aria-label',
        `Orientation ${i + 1}, ${orientation.replaceAll('/', ', ').replaceAll('#', 'filled ').replaceAll('.', 'empty ')}, ${boardsLabel(n)}, ${percent(n, map.total)}`,
      );
      button.querySelector('b').textContent = percent(n, map.total);
      button.querySelector('small').textContent = fmt(n);
      button.style.setProperty('--share', percent(n, map.total));
    }
    const max = Math.max(...map.hits);
    const stops = shapeStops(shape(active).color);
    const best = Math.max(0, ...map.hits.filter((_, i) => !pins.includes(i)));
    const next = map.hits.flatMap((n, i) => (n === best && !pins.includes(i) ? [i] : []));
    $('shapeBest').textContent = best
      ? `${best === map.n ? 'Always covered' : pins.length ? 'Most likely next' : 'Most often covered'}: ${coords(next)} (${percent(best, map.n)})`
      : 'You’ve marked the whole shape.';
    for (const [i, button] of tiles.entries()) {
      const n = map.hits[i];
      const marked = pins.includes(i);
      button.setAttribute('aria-disabled', !n);
      button.setAttribute('aria-pressed', marked);
      button.setAttribute('aria-label', `${coordinate(i)}, ${percent(n, map.n)}, ${boardsLabel(n)}`);
      button.textContent = marked ? '✓' : tilePercent(n, map.n);
      const fill = ramp(stops, n / max);
      button.style.backgroundColor = marked ? '' : css(fill);
      button.style.color = marked ? '' : inkOn(fill);
    }
    showFit();
    tip();
  }

  function resetMap() {
    pins = [];
    face = null;
    drawMap();
  }

  function selectShape(key) {
    active = key;
    profile = shapeProfile(boards, key);
    const { name, color } = shape(key);
    $('atlas').style.setProperty('--shape', color);
    for (const button of $('shapePicker').children) button.setAttribute('aria-pressed', button.dataset.key === key);
    $('mapTitle').textContent = name + ' coverage';
    orientations = [...new Set(profile.positions.map((p) => p.face))].toSorted();
    $('faces').innerHTML = orientations
      .map((f) => `<button>${silhouette(shape(key).type, f.split('/'))}<b></b><small></small></button>`)
      .join('');
    resetMap();

    const timing = timings.find((t) => t.key === key);
    $('shapeTime').innerHTML = timing
      ? `Hunters first hit it on throw ${timing.first} and finish it on throw ${timing.last} (medians).`
      : '';
    const pair = profile.pairs[0];
    $('pairNote').innerHTML = !pair
      ? ''
      : pair.together
        ? `It’s next to the ${shape(pair.key).name} most often, on ${percent(pair.together, pair.n)} of the ${boardsLabel(pair.n)} with both.`
        : 'It’s never been next to another shape.';
  }

  $('shapePicker').addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (button) selectShape(button.dataset.key);
  });
  grid.addEventListener('click', (e) => {
    const i = +e.target.dataset.mark;
    if (!map.hits[i]) return;
    pins = pins.includes(i) ? pins.filter((v) => v !== i) : [...pins, i];
    drawMap();
  });
  for (const event of ['pointerover', 'focusin'])
    grid.addEventListener(event, (e) => {
      if (e.target.dataset.mark != null) tip(+e.target.dataset.mark);
    });
  for (const event of ['pointerleave', 'focusout']) grid.addEventListener(event, () => tip());
  $('resetShape').addEventListener('click', resetMap);
  $('faces').addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    const selected = orientations[[...$('faces').children].indexOf(button)];
    face = face === selected ? null : selected;
    drawMap();
  });
  $('allFaces').addEventListener('click', () => {
    face = null;
    drawMap();
  });
  for (const [id, by] of [
    ['prevFit', -1],
    ['nextFit', 1],
  ])
    $(id).addEventListener('click', () => {
      pos = (pos + by + map.matches.length) % map.matches.length;
      showFit();
    });
  $('shapes').addEventListener('themechange', () => map && drawMap());
  selectShape(choices.find((k) => shape(k).type === 'magical_hat') ?? choices[0]);
}
