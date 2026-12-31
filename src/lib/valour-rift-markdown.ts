import { simulate } from '@/app/valour-rift-simulator/calc';
import { floorsData } from '@/app/valour-rift-floors/data';

import { join, list, table } from './agents/markdown';
import { getCatchRateData } from './game-data';
import { FLOOR_MICE, SHADE, TOTAL_ECLIPSE, valourRiftData, type ValourRiftData } from './valour-rift-mice';
import { BANDS, NORMAL_FLOOR_TYPES, eclipseLoot, eclipseStep, floorLength, syncHunts } from './valour-rift-tower';

const pct = (value: number) => (value * 100).toFixed(1) + '%';

function rules(): string {
  return join(
    '## How a run works',
    list([
      'Each lap is eight floors: seven normal floors, then a one-step Eclipse floor. Normal floors are 20 steps on floors 1–7 and 10 steps longer on every lap after (30 on floors 9–15, 40 on floors 17–23, 50 on floors 25–31).',
      'A catch moves you up Speed steps, one more with Champion’s Fire. A Terrified Adventurer catch moves twice that, or four times with String Stepping. A catch never carries past the Eclipse floor.',
      'You start with Sync hunts: 40 at level 1 and 10 more per level. Each Eclipse caught adds Siphon hunts: 5 per level, doubled by Super Siphon.',
      'With Ultimate Umbra, a missed mouse pushes you back 5 steps and a missed Bulwark of Ascent 10 steps, never below the start of your floor. Without it, misses cost nothing.',
      'The nth Eclipse drops 2n − 1 Fragments (Shade of the Eclipse) or Cores (The Total Eclipse) through the 10th, then 3 more each Eclipse. Champion’s Fire adds one.',
    ]),
    table(
      ['Eclipse', 'Floor', 'Step', 'Steps per normal floor on that lap', 'Fragments or Cores'],
      Array.from({ length: 10 }, (_, lap) => [
        lap + 1,
        (lap + 1) * 8,
        eclipseStep(lap),
        floorLength(lap) + ' steps',
        eclipseLoot(lap + 1),
      ]),
    ),
  );
}

/** The Markdown version of /valour-rift-simulator: the rules it follows and an example run. */
export function valourRiftSimulatorMarkdown(data: ValourRiftData = valourRiftData(getCatchRateData())): string {
  const example = simulate(
    {
      speed: 10,
      siphon: 5,
      umbra: true,
      superSiphon: true,
      stringStepping: true,
      fire: 'all',
      ultimate: 'all',
      power: 0,
      luck: 0,
      eclipsePower: 0,
      eclipseLuck: 0,
      startStep: 0,
      hunts: syncHunts(7),
      retreatFloor: 0,
    },
    data,
    5000,
  );
  return join(
    'Simulates the rest of a Valour Rift climb many times from your upgrades, augmentations, Champion’s Fire, Ultimate Charm use, and Rift power and luck. It reports the average floor and hunts, the chance of passing each Eclipse, Cores or Fragments, the floor cache’s sigils and secrets, and the cheese, Champion’s Fire, and Ultimate Charms used. Enter a step count and hunts left to continue a run in progress, a retreat floor, and the Eclipses after which you buy Speed or Sync.',
    rules(),
    '## Example: Ultimate Charm prestige push',
    'Speed 10, Sync 7, Siphon 5, Ultimate Umbra, Super Siphon, String Stepping, and Champion’s Fire and an Ultimate Charm on every hunt, over ' +
      example.runs.toLocaleString('en-US') +
      ' runs:',
    list([
      'Average floor ' +
        example.floor.toFixed(1) +
        ', ' +
        Math.round(example.hunts) +
        ' hunts, ' +
        example.loot.toFixed(0) +
        ' Cores of the Eclipse',
      ...example.eclipses.map(
        (row) => 'Ends past Eclipse ' + row.value + ': ' + pct(row.exactly) + ' (at least: ' + pct(row.atLeast) + ')',
      ),
    ]),
    'Attraction rates come from MH-Tools’ Valour Rift records. Catch rates use the community catch formula with each mouse’s Rift effectiveness.',
  );
}

/** The Markdown version of /valour-rift-floors: the floor cycle, and each band’s mice with Rift minlucks. */
export function valourRiftFloorsMarkdown(): string {
  const data = floorsData(getCatchRateData());
  const name = (type: string) => data.mice[type]?.name ?? type;
  const minluck = (type: string) => data.mice[type]?.minluck ?? 'none';
  const bands = BANDS.map((band, i) => {
    const pool = data.pools.umbra[i];
    const plain = data.pools.plain[i];
    const rate = (slot: string, rows: typeof pool) => rows.find((row) => row.slot === slot)?.rate ?? 0;
    const own = NORMAL_FLOOR_TYPES.flatMap((type) =>
      (['normal', 'champion'] as const)
        .filter((slot) => rate(slot, pool) > 0)
        .map((slot) => [
          type,
          name(FLOOR_MICE[type][slot]),
          pct(rate(slot, plain)),
          pct(rate(slot, pool)),
          minluck(FLOOR_MICE[type][slot]),
        ]),
    );
    const shared = pool
      .filter((row) => row.slot !== 'normal' && row.slot !== 'champion')
      .map((row) => [
        'Every floor',
        name(row.slot),
        rate(row.slot, plain) ? pct(rate(row.slot, plain)) : 'None',
        pct(row.rate),
        minluck(row.slot),
      ]);
    return join(
      '## ' + band.replace('-', '–'),
      table(['Floor type', 'Mouse', 'Attraction', 'With Ultimate Umbra', 'Rift minluck'], [...own, ...shared]),
    );
  });
  return join(
    'The tower repeats eight floor types in order: Puppetry, Thievery, Melee, Bard, Magic, Noble, Dusty, and Eclipse. Every eighth floor is an Eclipse floor with a single step. Every Valour Rift mouse needs a Rift trap.',
    list(
      NORMAL_FLOOR_TYPES.map(
        (type, i) => type + ': floors ' + [1, 9, 17].map((f) => f + i).join(', ') + ', and every 8 floors after',
      ),
    ),
    'Eclipse: floors 8, 16, 24, and every 8 floors after. ' +
      name(SHADE) +
      ' (Rift minluck ' +
      minluck(SHADE) +
      ') without Ultimate Umbra, ' +
      name(TOTAL_ECLIPSE) +
      ' (Rift minluck ' +
      minluck(TOTAL_ECLIPSE) +
      ') with it.',
    ...bands,
  );
}
