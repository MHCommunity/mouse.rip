// The Markdown versions of the Fiery Warpath and Sunken City calculators: the rules each one works from and the
// tables a reader would use without running them.

import {
  GROUPS,
  GROUP_CHARMS,
  GROUP_NAME,
  GROUP_POWER,
  SUPPORT_UNTIL,
  WARDENS_TO_CATCH,
  WAVES,
  WAVE_GROUPS,
  streakRemoved,
  waveSize,
} from '@/app/fiery-warpath-calculator/calc';
import { LOCATION as WARPATH } from '@/app/fiery-warpath-calculator/data';
import {
  ANCHOR_METRES,
  CATCH_METRES,
  DIVE_COST,
  JET_METRES,
  MISS_METRES,
  TREASURE,
  ZONES,
  ZONE_STEP,
  ZONE_TYPE_NAME,
} from '@/app/sunken-city-calculator/calc';
import { LOCATION as SUNKEN, zoneLoot } from '@/app/sunken-city-calculator/data';
import sunkenCityLoot from '@/data/generated/sunken-city-loot.json';
import { buildCatalog, type Catalog } from '@/lib/catch-rate/data';
import { getCatchRateData } from '@/lib/game-data';
import type { SetupLoot } from '@/types';
import { formatNumber } from '@/utils';

import { itemLink, join, list, listFormat, mouseLink, table } from './agents/markdown';

let cached: Catalog | undefined;
const catalog = () => (cached ??= buildCatalog(getCatchRateData()));

const mouse = (type: string) => {
  const found = catalog().mice.get(type);
  return found ? mouseLink(found) : type;
};
const charm = (type: string) => {
  const found = catalog().charms.get(type);
  return found ? itemLink(found) : type;
};
const powerName = (type: string) => type[0].toUpperCase() + type.slice(1);

export function fieryWarpathMarkdown(): string {
  const waveRows = WAVES.flatMap((wave) =>
    GROUPS.filter((group) => WAVE_GROUPS[wave][group]).map((group) => {
      const entry = WAVE_GROUPS[wave][group]!;
      return [`Wave ${wave}`, GROUP_NAME[group], mouse(entry.mouse), entry.count, powerName(GROUP_POWER[group])];
    }),
  );
  const charmRows = GROUPS.flatMap((group) => {
    const charms = GROUP_CHARMS[group];
    return charms ? [[GROUP_NAME[group], charm(charms.warpath), charm(charms.super)]] : [];
  });
  return join(
    '[Open the calculator](/fiery-warpath-calculator) to estimate the hunts and cheese for each wave from your own trap and charms. Bring extra cheese for misses. The calculation endpoint uses a single catch rate and equal attraction across groups for one wave. The browser uses attraction rates from MHCT and MH-Tools for the ' +
      (catalog().locationName.get(WARPATH) ?? 'Fiery Warpath') +
      '.',
    '## Waves\n\n' +
      `Wave 1 has ${waveSize(1)} mice, Wave 2 has ${waveSize(2)}, and Wave 3 has ${waveSize(3)}. A wave ends when every group is empty. Wave 4 takes ${WARDENS_TO_CATCH} catches of the ${mouse('desert_elite_gaurd')} before the ${mouse('desert_boss')} can be caught, and catching it earns a Warpath Victory.\n\n` +
      table(['Wave', 'Group', 'Mouse', 'Mice', 'Weak to'], waveRows),
    '## Streaks\n\n' +
      'Catching the same mouse 3, 6, and 9 times in a row makes 2, 4, and 6 more of it retreat. A miss, a hunt that attracts nothing, or any other mouse ends the streak.\n\n' +
      table(
        ['Streak', 'Mice removed'],
        [3, 6, 9].map((streak) => [streak, streakRemoved(streak)]),
      ),
    '## Support mice\n\n' +
      list([
        `${mouse('desert_general')}: catching it makes as many of each group retreat as your streak was long, or 1 with no streak.`,
        `${mouse('desert_supply')}: missing it adds 1 mouse to each group. Friends hunting in the Fiery Warpath can sometimes stop that.`,
        `Both leave once fewer than ${SUPPORT_UNTIL[1]}, ${SUPPORT_UNTIL[2]}, or ${SUPPORT_UNTIL[3]} mice are left in Waves 1, 2, and 3.`,
        `${mouse('desert_beast')}: only shows up at a streak of 7 or more, more often the longer the streak. Catching it ends the streak.`,
      ]),
    '## Charms\n\n' +
      'Each Warpath charm makes its group more likely to be attracted, and is used up when it attracts one. The Super version also adds a 50% power bonus against its group. Artillery has no charm.\n\n' +
      table(['Group', 'Warpath charm', 'Super charm'], charmRows) +
      '\n\n' +
      list([
        `${charm('flame_march_general_trinket')} and ${charm('super_flame_march_general_trinket')}: attract the Crimson Commander more often. The Super version disarms after each hunt.`,
        `${charm('gargantua_trinket')}: at a streak of 7 or more, only the Gargantuamouse is attracted.`,
        `${charm('flamebane_trinket')}: 150% power bonus against the Marching Flame.`,
        `${charm('monger_trinket')}: more loot from the Warmonger.`,
      ]),
    'Rules from [MHWiki](https://mhwiki.hitgrab.com/wiki/index.php/Fiery_Warpath).',
  );
}

export function sunkenCityMarkdown(): string {
  const loot = zoneLoot(sunkenCityLoot.setups as unknown as SetupLoot[]);
  const zoneMice = (stage: string) => {
    const population =
      catalog().populations.find(
        (p) => p.location === SUNKEN && p.stage === stage && p.cheese === 'gouda_cheese' && p.charm === '-',
      ) ?? catalog().populations.find((p) => p.location === SUNKEN && p.stage === stage && p.charm === '-');
    return population ? listFormat.format(population.mice.map((entry) => mouse(entry.type))) : '';
  };
  const depth = (from: number, to: number) =>
    Number.isFinite(to) ? `${formatNumber(from)}–${formatNumber(to)} m` : `${formatNumber(from)} m and deeper`;
  const lootText = (stage: string) => {
    const drops = loot[stage]?.all ?? {};
    return TREASURE.filter((item) => (drops[item.type]?.perCatch ?? 0) >= 0.1)
      .map((item) => `${item.name} ${drops[item.type].perCatch.toFixed(1)}`)
      .join(', ');
  };
  return join(
    '[Open the calculator](/sunken-city-calculator) to estimate how deep a dive goes on your Oxygen Canisters, the hunts it takes, and the treasure it brings up with your trap and charms.',
    '## Diving\n\n' +
      list([
        `A dive costs ${DIVE_COST} Oxygen Canisters to start and 1 each hunt. It ends when they run out.`,
        `A catch moves you ${CATCH_METRES} m, ${ANCHOR_METRES} m with an anchor charm, and ${JET_METRES} m with a Water Jet Charm or Smart Water Jet Charm.`,
        `A missed catch moves you ${MISS_METRES} m. A hunt that attracts nothing doesn’t move you.`,
        `Zones are drawn at random, each a multiple of ${ZONE_STEP} m long.`,
        'Sunken City mice are weak only to Hydro. The Depth Charge Base adds 1,000 power on a dive.',
      ]),
    '## Charms\n\n' +
      list([
        `${charm('water_jet_trinket')}: ${JET_METRES} m on a catch, used up only on a catch.`,
        `${charm('smart_water_jet_trinket')}: ${JET_METRES} m on a catch, then disarms.`,
        `${charm('brilliant_water_jet_trinket')}: moves you to the end of the zone, then disarms.`,
        `${charm('anchor_trinket')}, ${charm('festive_anchor_trinket')}, ${charm('golden_anchor_trinket')}, and ${charm('spiked_anchor_trinket')}: ${ANCHOR_METRES} m on a catch. The Golden Anchor adds a Sand Dollar when a mouse drops some.`,
        `${charm('ultimate_anchoring_trinket')}: catches every mouse it attracts, ${ANCHOR_METRES} m a catch, and is sometimes not used up.`,
        `${charm('oxygen_burst_trinket')}: adds an Oxygen Canister when a mouse drops some.`,
      ]),
    '## Zones\n\nLoot is the average per catch from MHCT.\n\n' +
      table(
        ['Zone', 'Type', 'Depth', 'Mice', 'Loot per catch'],
        ZONES.map((zone) => [
          zone.stage,
          ZONE_TYPE_NAME[zone.type],
          depth(zone.from, zone.to),
          zoneMice(zone.stage),
          lootText(zone.stage),
        ]),
      ),
    'Rules from [MHWiki](https://mhwiki.hitgrab.com/wiki/index.php/Sunken_City).',
  );
}
