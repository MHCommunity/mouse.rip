import { coordinate } from './stats.js';

export function tileGrid(grid, attribute) {
  const tiles = [];
  grid.innerHTML = '<span></span>' + Array.from({ length: 11 }, (_, k) => `<span class="ax">${k + 1}</span>`).join('');
  for (let i = 0; i < 66; i++) {
    if (i % 11 === 0) grid.insertAdjacentHTML('beforeend', `<span class="ax">${coordinate(i)[0]}</span>`);
    const tile = document.createElement('button');
    tile.dataset[attribute] = i;
    tile.tabIndex = i ? -1 : 0;
    tiles.push(tile);
    grid.append(tile);
  }

  grid.addEventListener('focusin', (e) => {
    for (const tile of tiles) tile.tabIndex = tile === e.target ? 0 : -1;
  });
  grid.addEventListener('keydown', (e) => {
    const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -11, ArrowDown: 11 }[e.key];
    if (!delta) return;
    e.preventDefault();
    const i = +e.target.dataset[attribute];
    if (Math.abs(delta) === 1 && Math.floor(i / 11) !== Math.floor((i + delta) / 11)) return;
    tiles[i + delta]?.focus();
  });
  return tiles;
}
