import { coordinate } from './stats.js';

// One complete game from the Dec 18 export. Lookup indexes belong to that file.
const example = [
  0,
  1,
  1,
  50,
  'ONDCZYEBMP2a0lbQjkmF4X3RG5',
  'hhhhhhhhmhhhchhhhmhhhchchc',
  '6.6888.....666888......21111.....22211.......2.11.................',
  0,
];
const names = { 1: 'Magical Hat', 2: 'Star', 6: 'Cookie', 8: 'Large Gift' };

export function bindDataGuide() {
  const dialog = document.getElementById('dataGuide');
  const slider = dialog.querySelector('input');
  const grid = dialog.querySelector('.exampleGrid');
  const alphabet = dialog.dataset.alphabet;
  const [, , , , throws, results, layout] = example;
  const pair = dialog.querySelectorAll('.examplePair code');
  dialog.querySelector('.exampleRow').textContent = JSON.stringify(example).replaceAll(',"', ',\n "');
  slider.max = throws.length;
  for (const code of layout) {
    const cell = document.createElement('span');
    cell.textContent = code;
    cell.dataset.shape = code;
    grid.append(cell);
  }

  function showThrow() {
    const n = slider.valueAsNumber - 1;
    const tile = alphabet.indexOf(throws[n]);
    const shape = names[layout[tile]];
    const result = { m: 'Miss', h: 'Hit ' + shape, c: 'Completed ' + shape }[results[n]];
    dialog.querySelector('output').textContent =
      `Throw ${n + 1} of ${throws.length}: ${throws[n]} is ${coordinate(tile)} (${result})`;
    for (const [i, text] of [throws, results].entries()) {
      const mark = document.createElement('mark');
      mark.textContent = text[n];
      pair[i].replaceChildren(text.slice(0, n), mark, text.slice(n + 1));
    }
    grid.querySelector('.current')?.classList.remove('current');
    grid.children[tile].classList.add('current');
  }

  slider.addEventListener('input', showThrow);
  document.getElementById('getData').addEventListener('click', () => {
    slider.value = 1;
    showThrow();
    dialog.showModal();
    dialog.scrollTop = 0;
  });
}
