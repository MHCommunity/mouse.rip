# mousehunt-catch-rate

Estimate how often a MouseHunt trap catches a mouse, find the luck needed for a guaranteed catch, or rank the equipment a hunter owns. This is the calculation engine behind [mouse.rip](https://mouse.rip). It ships as ES modules with TypeScript declarations and has no runtime dependencies.

```sh
npm install mousehunt-catch-rate
```

Import the subpaths you need. There is no default entry point.

## One mouse

Pass the trap’s effectiveness (1 for 100%), power, and luck, then the mouse’s power. The result is the chance of a catch given attraction, from 0 to 1.

```js
import { catchRate, minluck } from 'mousehunt-catch-rate/engine';

console.log(catchRate(1, 1000, 0, 1000)); // 0.5
console.log(minluck(1, 1900)); // 31
```

`minluck` returns `undefined` when the power type has no effect on the mouse.

## Compare two traps in the Meadow

For a location estimate, supply the mice, attraction rates, and equipment stats. The package makes no network requests. Download the [mouse.rip catalog](https://api.mouse.rip/catch-rate-data) once and reuse it across calculations.

```sh
curl -fsS https://api.mouse.rip/catch-rate-data -o catch-rate.json
```

`formatVersion` identifies the table layout. `buildCatalog` accepts version 1 and older unversioned copies with the same layout. It throws on an unknown version. The API’s [file hashes](https://api.mouse.rip/versions) tell you when the data changes.

Save this example as `meadow.mjs` beside the downloaded file and run `node meadow.mjs` with Node.js 22.12 or newer.

```js
import raw from './catch-rate.json' with { type: 'json' };
import { bestSetups } from 'mousehunt-catch-rate/best-setup';
import { buildCatalog } from 'mousehunt-catch-rate/data';
import { estimate } from 'mousehunt-catch-rate/engine';

const catalog = buildCatalog(raw);
const setup = {
  location: 'meadow',
  stage: '-',
  cheese: 'cheddar_cheese',
  weapon: 'tacky_glue_trap_weapon',
  base: 'wooden_base',
  charm: '',
  goldenShield: false,
  riftstalker: false,
  bonusPower: 0,
  bonusLuck: 0,
  extras: {},
};

const result = estimate(setup, catalog);
if (result) console.log(result.overall);

const gear = {
  weapons: [setup.weapon, 'high_tension_spring_weapon'],
  bases: [setup.base],
  charms: [],
};
const ranked = bestSetups(setup, catalog, gear, { kind: 'catches' });
console.table(ranked.map(({ weapon, catches, catchRate }) => ({ weapon, catches, catchRate })));
```

A trap can catch a larger share of the mice it attracts and still bring in fewer mice per hunt. Rank by `catches` for expected catches per 100 hunts, or by `catchRate` for the fraction of attracted mice caught. Other goals are `points`, `gold`, and `{ kind: 'mouse', mouse: 'white' }`.

Use the catalog's type IDs for equipment, cheese, and mice. An empty `charms` list keeps the current charm. For large searches the engine tries additional charms on the strongest weapon and base pairs. Without matching equipment or population data, `estimate` returns `undefined` and `bestSetups` can return an empty list.

## Modules

| Import path                       | Contents                                                     |
| --------------------------------- | ------------------------------------------------------------ |
| `mousehunt-catch-rate/engine`     | Catch formula, trap stats, estimates, and the `Setup` type   |
| `mousehunt-catch-rate/data`       | `buildCatalog`, `RawCatchRateData`, and `Catalog`            |
| `mousehunt-catch-rate/best-setup` | Setup rankings, charm comparisons, scoring, and tie handling |
| `mousehunt-catch-rate/bonuses`    | Aura and codex bonuses                                       |
| `mousehunt-catch-rate/special`    | Equipment sets, cheese attraction, and special cases         |
| `mousehunt-catch-rate/stages`     | Iceberg stage selection for different bases                  |

## Credits

The calculations build on the community's catch formula by mmalks, tsitu's MH-Tools, and MouseHunt Improved. The catalog uses attraction data from MHCT and MH-Tools. Estimates depend on the supplied data and bonuses.

[MIT license](LICENSE.md)
