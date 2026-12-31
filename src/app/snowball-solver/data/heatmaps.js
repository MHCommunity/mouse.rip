import { coordinate, hitRates, nthThrow, palette, inkOn, ramp } from './stats.js';
import { saveMap } from './export-map.js';
import { count, fmt } from './text.js';

const pct = (v, digits = 0) => (100 * v).toFixed(digits) + '%';

const columns = Array.from({ length: 11 }, (_, i) => `<th scope="col">${i + 1}</th>`).join('');
const rows = Array.from(
  { length: 6 },
  (_, i) => `<tr><th scope="row">${String.fromCharCode(65 + i)}</th>${'<td></td>'.repeat(11)}</tr>`,
).join('');

function createMap(section) {
  const table = section.querySelector('table');
  table.innerHTML = `<thead><tr><td></td>${columns}</tr></thead><tbody>${rows}</tbody>`;
  const cells = [...table.querySelectorAll('tbody td')];
  const button = section.querySelector('.download');
  const note = section.querySelector('.note');
  const [low, bar, high] = section.querySelector('.scale').children;
  const percent = section.id !== 'throws';
  let values;
  let legend;

  function paint() {
    const finite = values.filter(Number.isFinite);
    // Hit rate spans the real tiles only. Column 11 is always a miss, so letting its 0% set the
    // low end would push every other tile into the dark half of the scale.
    const rate = section.id === 'hit-rate';
    const scaled = rate ? values.filter((v, i) => i % 11 !== 10 && Number.isFinite(v)) : finite;
    const min = rate && scaled.length ? Math.min(...scaled) : 0;
    const max = Math.max(...scaled, 0);
    const stops = palette();
    button.disabled = !finite.length;
    cells.forEach((el, i) => {
      const v = values[i];
      const fraction = max > min ? Math.min(1, Math.max(0, (v - min) / (max - min))) : max ? 1 : 0;
      const fill = Number.isFinite(v) ? ramp(stops, fraction) : null;
      el.style.backgroundColor = fill ? `rgb(${fill.join(' ')})` : '';
      el.style.color = fill && v ? inkOn(fill) : '';
    });
    const flat = max ? stops.at(-1) : stops[0];
    legend = max > min ? stops : [flat, flat];
    low.textContent = percent ? pct(min) : '0';
    high.textContent = percent ? pct(max) : count(max, 'throw');
    bar.style.background = `linear-gradient(90deg,${legend.join(',')})`;
    bar.parentElement.hidden = !finite.length;
  }
  section.addEventListener('themechange', paint);

  button.addEventListener('click', async () => {
    button.disabled = true;
    button.textContent = 'Saving…';
    try {
      await saveMap({
        title: section.querySelector('h2').textContent + ' by tile',
        dates: document.getElementById('dates').textContent,
        caption: note.textContent,
        values: values.map((v) => (Number.isFinite(v) ? (percent ? pct(v, 1) : fmt(v)) : '–')),
        colors: cells.map((el) => {
          const { backgroundColor, color } = getComputedStyle(el);
          return { backgroundColor, color };
        }),
        legend,
        low: low.textContent,
        high: high.textContent,
      });
      button.textContent = 'Save PNG';
    } catch {
      button.textContent = 'Save failed. Retry';
    } finally {
      button.disabled = false;
    }
  });

  return (data, caption, describe) => {
    values = data;
    note.textContent = caption;
    cells.forEach((el, i) => {
      const v = values[i];
      const label = percent ? pct(v) : v >= 1000 ? (v / 1000).toFixed(v >= 10000 ? 0 : 1) + 'k' : fmt(v);
      const detail = describe(i);
      el.textContent = Number.isFinite(v) ? label : '–';
      el.title = `${coordinate(i)}: ${detail}`;
      el.setAttribute('aria-label', (Number.isFinite(v) ? label : 'No value') + ', ' + detail);
    });
    paint();
  };
}

const details =
  ({ hits, counts }) =>
  (i) =>
    `${count(hits[i], 'hit')} in ${count(counts[i], 'throw')}`;

// `maps` and `order` come from the summary: totals by tile, then the same by throw number.
export function createHeatmaps({ maps, order }, signal) {
  const nav = document.getElementById('mapNav');
  const links = [...nav.querySelectorAll('a')];
  const sections = links.map((link) => document.getElementById(link.hash.slice(1)));
  const coverage = createMap(document.getElementById('coverage'));
  const throws = createMap(document.getElementById('throws'));
  const rate = createMap(document.getElementById('hit-rate'));
  const reset = document.getElementById('showAll');
  const { layouts, covered } = maps;
  const rates = hitRates(maps.counts, maps.hits);
  coverage(
    covered.map((n) => (layouts ? n / layouts : NaN)),
    layouts ? '' : 'No known layouts yet.',
    (i) => `${fmt(covered[i])} of ${count(layouts, 'known layout')} covered`,
  );
  rate(
    rates,
    !rates.some(Number.isFinite)
      ? 'No tile has 30 throws yet.'
      : rates.every(Number.isFinite)
        ? ''
        : 'Tiles need 30 throws to get a number.',
    details(maps),
  );

  const total = maps.counts.reduce((sum, n) => sum + n, 0);
  function showAll() {
    reset.hidden = true;
    throws(total ? maps.counts : maps.counts.map(() => NaN), total ? '' : 'No throws recorded yet.', details(maps));
  }
  showAll();
  reset.addEventListener('click', showAll);

  // Following a bar from Stats only changes the Throws map.
  function showThrow(type, n) {
    const [counts, hits] = nthThrow(order, type, n);
    const label = type === 'all' ? 'board' : type === 'regular' ? 'Regular board' : 'Deluxe board';
    const boards = counts.reduce((sum, v) => sum + v, 0);
    throws(counts, `Where throw ${n} went on ${count(boards, label)}.`, details({ counts, hits }));
    reset.hidden = false;
  }

  let current;
  function updateNav() {
    if (nav.hidden) return;
    const line = innerHeight * 0.35;
    const atEnd = scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 1;
    const active = atEnd
      ? links.at(-1)
      : (links[sections.findLastIndex((el) => el.getBoundingClientRect().top <= line)] ?? links[0]);
    if (current === active) return;
    current?.removeAttribute('aria-current');
    active.setAttribute('aria-current', 'location');
    current = active;
  }
  window.addEventListener('scroll', updateNav, { passive: true, signal });
  window.addEventListener('resize', updateNav, { signal });
  function navigate(hash) {
    const target = sections.find((section) => '#' + section.id === hash);
    if (!reset.hidden && hash !== '#throws') showAll();
    return target;
  }
  return { navigate, showThrow, updateNav };
}
