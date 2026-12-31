/**
 * The crown planner: read a hunter's catch counts, then find the spots where their trap brings in the most catches
 * of mice that still need them for a King's Crown.
 *
 * Crown thresholds are from MHWiki's King's Crowns page: Bronze at 10 catches of a mouse, Silver at 100, Gold at 500,
 * Platinum at 1,000, and Diamond at 2,500.
 */

import { measuredFirst } from '@/lib/attraction';
import type { Catalog } from '@/lib/catch-rate/data';
import { estimate, type Setup } from '@/lib/catch-rate/engine';
import { EMPTY_SETUP } from '@/lib/catch-rate/options';
import { pickerStage, resolveStage } from '@/lib/catch-rate/stages';
import { mouseNameKey, plainName } from '@/lib/map-plan';

export const CROWNS = [
  { key: 'bronze', name: 'Bronze', catches: 10 },
  { key: 'silver', name: 'Silver', catches: 100 },
  { key: 'gold', name: 'Gold', catches: 500 },
  { key: 'platinum', name: 'Platinum', catches: 1000 },
  { key: 'diamond', name: 'Diamond', catches: 2500 },
] as const;

export type Crown = (typeof CROWNS)[number];
export type CrownKey = Crown['key'];

export const CROWN_KEYS: readonly CrownKey[] = CROWNS.map((crown) => crown.key);

export function crownByKey(key: CrownKey): Crown {
  return CROWNS.find((crown) => crown.key === key)!;
}

/** The best crown a mouse has at this many catches, or undefined below Bronze. */
export function crownFor(count: number): Crown | undefined {
  return CROWNS.findLast((crown) => count >= crown.catches);
}

/** The next crown above this many catches, or undefined at Diamond. */
export function nextCrown(count: number): Crown | undefined {
  return CROWNS.find((crown) => count < crown.catches);
}

/** The most catches a line can hold. No mouse is anywhere near it, so a bigger number is a mistake in the paste. */
const MAX_COUNT = 10_000_000;

export interface ParsedCatches {
  /** Mouse type and catches, in the order the mice were first read. */
  counts: Map<string, number>;
  /** Names with a count that match no mouse. */
  unknown: string[];
  /** Names with no count beside or next to them. */
  uncounted: string[];
}

/**
 * Names to mouse types: each mouse's name with and without "Mouse", its type, and the short name tsitu's Crown
 * Solver bookmarklet sends for a mouse with "Mouse" inside its name ("Three" for Three Mouseketeers).
 */
export function indexMice(mice: Iterable<{ type: string; name: string; abbreviatedName?: string }>) {
  const index = new Map<string, string>();
  const list = [...mice];
  // Types first, so a name always wins over a type that spells another mouse's name (desert_archer is the Flame
  // Archer; Desert Archer is desert_archer_weak).
  for (const mouse of list) index.set(mouseNameKey(mouse.type.replaceAll('_', ' ')), mouse.type);
  const truncated = new Map<string, string>();
  for (const mouse of list) {
    const inside = mouse.name.indexOf(' Mouse');
    if (inside > 0 && !mouse.name.endsWith(' Mouse')) {
      truncated.set(mouseNameKey(mouse.name.slice(0, inside)), mouse.type);
    }
  }
  for (const [key, type] of truncated) if (!index.has(key)) index.set(key, type);
  for (const mouse of list) {
    index.set(mouseNameKey(mouse.name), mouse.type);
    if (mouse.abbreviatedName) index.set(mouseNameKey(mouse.abbreviatedName), mouse.type);
  }
  return index;
}

/** Crown group headings and notes in MouseHunt Improved's King's Crowns export, which carry no mouse. */
const HEADING =
  /^(?:(?:bronze|silver|gold|platinum|diamond|no|none|uncrowned)\s+crowns?(?:\s*\(\s*[\d,]+\s*\))?|earned at [\d,]+ catch(?:es)?|mouse stats by crowns|total crowns.*)$/i;

/** A count as pasted: digits with optional thousands separators. */
const COUNT = /^\d{1,3}(?:[,.\s]\d{3})+$|^\d+$/;

function readCount(text: string): number | undefined {
  const value = text.trim();
  if (!COUNT.test(value)) return undefined;
  const count = Number(value.replace(/[,.\s]/g, ''));
  return Number.isSafeInteger(count) && count <= MAX_COUNT ? count : undefined;
}

type Token = { name: string; count?: number } | { count: number; name?: undefined };

/** One line: a name, a count, or both (tab, comma, colon, or space between them, either way round). */
function readLine(line: string): Token | undefined {
  const text = plainName(line.replace(/\u00a0/g, ' '));
  if (!text || HEADING.test(text)) return;
  const alone = readCount(text);
  if (alone !== undefined) return { count: alone };

  const cells = text
    .split('\t')
    .map((cell) => cell.trim())
    .filter(Boolean);
  if (cells.length > 1) {
    const count = cells.map(readCount).find((value) => value !== undefined);
    const name = cells.find((cell) => readCount(cell) === undefined);
    // A spreadsheet's header row.
    if (count === undefined && cells.some((cell) => /^(?:mouse|mice|name|catch(?:es)?|count)$/i.test(cell))) return;
    return name === undefined ? { count: count! } : { name, count };
  }

  const after = /^(.+?)(?:\s*[,:;=|]\s*|\s+(?:[x×-]\s*)?)(\d{1,3}(?:,\d{3})+|\d+)$/.exec(text);
  const afterCount = after ? readCount(after[2]) : undefined;
  if (after && afterCount !== undefined) return { name: after[1], count: afterCount };
  const before = /^(\d{1,3}(?:,\d{3})+|\d+)(?:\s*[,:;=|x×-]\s*|\s+)(.+)$/.exec(text);
  const beforeCount = before ? readCount(before[1]) : undefined;
  if (before && beforeCount !== undefined) return { name: before[2], count: beforeCount };
  return { name: text };
}

/** JSON from tsitu's bookmarklet (`{"Glazy": 120}`) or the game's hunting stats (`[{"name", "num_catches"}]`). */
function readJson(text: string): [string, number][] | undefined {
  if (!/^[[{]/.test(text)) return;
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return;
  }
  const count = (value: unknown) =>
    typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= MAX_COUNT
      ? value
      : typeof value === 'string'
        ? readCount(value)
        : undefined;
  const stats =
    data && typeof data === 'object' && 'hunting_stats' in data
      ? (data as { hunting_stats: unknown }).hunting_stats
      : data;
  const list: unknown[] = Array.isArray(stats)
    ? stats
    : stats && typeof stats === 'object'
      ? Object.entries(stats).map(([name, value]) =>
          value && typeof value === 'object' ? value : { name, num_catches: value },
        )
      : [];
  const rows: [string, number][] = [];
  for (const row of list) {
    if (!row || typeof row !== 'object') continue;
    const entry = row as Record<string, unknown>;
    const name = entry.name ?? entry.mouse;
    const n = count(entry.num_catches ?? entry.catches ?? entry.count);
    if (typeof name === 'string' && n !== undefined) rows.push([name, n]);
  }
  return rows;
}

/**
 * Catch counts from pasted text. Reads:
 *
 * - MouseHunt Improved's King's Crowns export (a count line, then the mouse's name, under crown headings),
 * - tsitu's Crown Solver list (the mouse's name, then its count, on alternating lines) and its bookmarklet's JSON,
 * - the game's hunting stats JSON, and
 * - one mouse a line with its count after or before the name, split by a tab, comma, colon, or space.
 *
 * A mouse pasted twice keeps its higher count.
 */
export function parseCatches(text: string, index: ReadonlyMap<string, string>): ParsedCatches {
  const counts = new Map<string, number>();
  const unknown: string[] = [];
  const uncounted: string[] = [];
  const add = (name: string, count: number) => {
    const type = index.get(mouseNameKey(name));
    if (!type) {
      if (!unknown.includes(name)) unknown.push(name);
      return;
    }
    counts.set(type, Math.max(count, counts.get(type) ?? 0));
  };

  const trimmed = text.trim();
  const json = readJson(trimmed);
  if (json) {
    for (const [name, count] of json) add(name, count);
    return { counts, unknown, uncounted };
  }

  const tokens = trimmed
    .split(/\r?\n/)
    .map(readLine)
    .filter((token): token is Token => token !== undefined);
  // A list of names and counts on their own lines goes one way round all the way down. The first pair decides it.
  let countFirst: boolean | undefined;
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const next = tokens[i + 1];
    if (token.name !== undefined && token.count !== undefined) {
      add(token.name, token.count);
      continue;
    }
    if (token.name !== undefined) {
      if (countFirst !== true && next && next.name === undefined) {
        countFirst = false;
        add(token.name, next.count);
        i++;
      } else uncounted.push(token.name);
      continue;
    }
    if (countFirst !== false && next && next.name !== undefined && next.count === undefined) {
      countFirst = true;
      add(next.name, token.count);
      i++;
    }
  }
  return { counts, unknown, uncounted };
}

/** The trap the planner tries at every spot. Each weapon is tried, and the one that does best there is used. */
export interface CrownGear {
  weapons: string[];
  base: string;
  charm: string;
  goldenShield: boolean;
  riftstalker: boolean;
  bonuses: string[];
  dragonsMight: boolean;
  bonusPower: number;
  bonusLuck: number;
  umbraFloor: number;
}

/** A location, stage, and cheese with attraction data, and what each weapon catches there. */
export interface SpotRates {
  sample?: number;
  location: string;
  /** The stage as the data has it, '-' for none. */
  stage: string;
  cheese: string;
  byWeapon: { weapon: string; mice: { type: string; perHunt: number }[] }[];
}

export function setupFor(gear: CrownGear, spot: { location: string; stage: string; cheese: string }, weapon: string) {
  return {
    ...EMPTY_SETUP,
    location: spot.location,
    stage: spot.stage,
    cheese: spot.cheese,
    weapon,
    base: gear.base,
    charm: gear.charm,
    goldenShield: gear.goldenShield,
    riftstalker: gear.riftstalker,
    bonuses: gear.bonuses,
    bonusPower: gear.bonusPower,
    bonusLuck: gear.bonusLuck,
    extras: { dragonsMight: gear.dragonsMight, umbraFloor: gear.umbraFloor },
  } satisfies Setup;
}

/**
 * Every location, stage, and cheese the catch rate data has, with the expected catches of each mouse per hunt for
 * each weapon. An Iceberg stage is the version for the chosen base. Spots no weapon can estimate are left out.
 */
export function spotRates(catalog: Catalog, gear: CrownGear): SpotRates[] {
  const weapons = [...new Set(gear.weapons)].filter((weapon) => catalog.weapons.has(weapon));
  if (!weapons.length || !catalog.bases.has(gear.base)) return [];
  const seen = new Set<string>();
  const spots: SpotRates[] = [];
  for (const population of catalog.populations) {
    if (population.charm !== '-' && population.charm !== gear.charm) continue;
    const stage = resolveStage(catalog, population.location, pickerStage(population.stage), gear.base);
    const key = population.location + '|' + stage + '|' + population.cheese;
    if (seen.has(key)) continue;
    seen.add(key);
    const spot = { location: population.location, stage, cheese: population.cheese };
    const byWeapon: SpotRates['byWeapon'] = [];
    let sample = 0;
    for (const weapon of weapons) {
      const result = estimate(setupFor(gear, spot, weapon), catalog);
      if (!result) continue;
      sample = result.population.sample;
      byWeapon.push({
        weapon,
        mice: result.mice
          .filter((mouse) => mouse.catches > 0)
          .map((mouse) => ({ type: mouse.type, perHunt: mouse.catches / 100 })),
      });
    }
    if (byWeapon.length) spots.push({ ...spot, byWeapon, sample });
  }
  return spots;
}

export interface Need {
  type: string;
  count: number;
  /** Catches left to reach the target crown. */
  toTarget: number;
  /** The next crown on the way to the target, and the catches left to it. */
  next: Crown;
  toNext: number;
}

/**
 * The mice short of the target crown. `universe` adds mice that aren't in the counts, at 0 catches, for a hunter
 * who wants every mouse rather than the ones they listed.
 */
export function needsFor(counts: ReadonlyMap<string, number>, target: CrownKey, universe: Iterable<string> = []) {
  const goal = crownByKey(target).catches;
  const needs = new Map<string, Need>();
  const add = (type: string, count: number) => {
    if (count >= goal || needs.has(type)) return;
    const next = nextCrown(count)!;
    needs.set(type, { type, count, toTarget: goal - count, next, toNext: next.catches - count });
  };
  for (const [type, count] of counts) add(type, count);
  for (const type of universe) add(type, counts.get(type) ?? 0);
  return needs;
}

/**
 * How a spot is scored: `catches` is the expected catches per hunt of mice that still need them; `crowns` weighs each
 * catch by how close it brings its mouse to the next crown (a catch for a mouse 2 short counts as half a crown),
 * which favors mice nearly there, as tsitu's Crown Solver does.
 */
export type CrownSort = 'catches' | 'crowns';

export interface RankedSpot {
  sample?: number;
  location: string;
  stage: string;
  cheese: string;
  weapon: string;
  /** Catches per hunt of mice short of the target. */
  catches: number;
  /** Sum over those mice of catches per hunt over the catches left to the next crown. */
  crowns: number;
  mice: { type: string; perHunt: number; need: Need }[];
}

function scored(byWeapon: SpotRates['byWeapon'][number], needs: ReadonlyMap<string, Need>) {
  let catches = 0;
  let crowns = 0;
  const mice: RankedSpot['mice'] = [];
  for (const { type, perHunt } of byWeapon.mice) {
    const need = needs.get(type);
    if (!need) continue;
    catches += perHunt;
    crowns += perHunt / need.toNext;
    mice.push({ type, perHunt, need });
  }
  mice.sort((a, b) => b.perHunt - a.perHunt);
  return { weapon: byWeapon.weapon, catches, crowns, mice };
}

/** Spots with catches that count, best first, each with the weapon that does best there. */
export function rankSpots(spots: SpotRates[], needs: ReadonlyMap<string, Need>, sort: CrownSort): RankedSpot[] {
  const ranked: RankedSpot[] = [];
  for (const spot of spots) {
    let best: ReturnType<typeof scored> | undefined;
    for (const entry of spot.byWeapon) {
      const result = scored(entry, needs);
      if (!best || result[sort] > best[sort]) best = result;
    }
    if (best && best.catches > 0) {
      ranked.push({ sample: spot.sample, location: spot.location, stage: spot.stage, cheese: spot.cheese, ...best });
    }
  }
  const other = sort === 'catches' ? 'crowns' : 'catches';
  return ranked.sort((a, b) => measuredFirst(a, b) || b[sort] - a[sort] || b[other] - a[other]);
}

export interface LocationGroup {
  location: string;
  /** The best spot's score. */
  score: number;
  spots: RankedSpot[];
}

/** Ranked spots gathered under their locations, in the order of each location's best spot. */
export function groupByLocation(ranked: RankedSpot[], sort: CrownSort): LocationGroup[] {
  const groups = new Map<string, LocationGroup>();
  for (const spot of ranked) {
    let group = groups.get(spot.location);
    if (!group) {
      group = { location: spot.location, score: spot[sort], spots: [] };
      groups.set(spot.location, group);
    }
    group.spots.push(spot);
  }
  return [...groups.values()];
}

export interface BestSpot {
  sample?: number;
  location: string;
  stage: string;
  cheese: string;
  weapon: string;
  perHunt: number;
}

/** Each mouse's best spot: where one of the weapons catches it most often per hunt. */
export function bestSpotByMouse(spots: SpotRates[]): Map<string, BestSpot> {
  const best = new Map<string, BestSpot>();
  for (const spot of spots) {
    for (const { weapon, mice } of spot.byWeapon) {
      for (const { type, perHunt } of mice) {
        const previous = best.get(type);
        if (perHunt > 0 && (!previous || (measuredFirst(spot, previous) || previous.perHunt - perHunt) < 0)) {
          best.set(type, {
            sample: spot.sample,
            location: spot.location,
            stage: spot.stage,
            cheese: spot.cheese,
            weapon,
            perHunt,
          });
        }
      }
    }
  }
  return best;
}

/** Mice nearest their next crown: fewest catches left, then the fewest hunts at their best spot. */
export function closestCrowns(needs: ReadonlyMap<string, Need>, best: ReadonlyMap<string, BestSpot>) {
  const hunts = (need: Need) => {
    const spot = best.get(need.type);
    return spot ? need.toNext / spot.perHunt : Infinity;
  };
  return [...needs.values()]
    .map((need) => ({ need, spot: best.get(need.type), hunts: hunts(need) }))
    .sort((a, b) => a.need.toNext - b.need.toNext || a.hunts - b.hunts || a.need.type.localeCompare(b.need.type));
}

export interface CrownTotal {
  crown: Crown;
  /** Mice with at least this crown. */
  earned: number;
  /** Mice short of it. */
  short: number;
  /** Catches the mice short of it still need. */
  catchesLeft: number;
}

/** For each crown, how many of the mice have it and how many catches the rest need. */
export function crownTotals(counts: ReadonlyMap<string, number>, universe: Iterable<string> = []): CrownTotal[] {
  const all = new Map(counts);
  for (const type of universe) if (!all.has(type)) all.set(type, 0);
  return CROWNS.map((crown) => {
    let earned = 0;
    let catchesLeft = 0;
    for (const count of all.values()) {
      if (count >= crown.catches) earned++;
      else catchesLeft += crown.catches - count;
    }
    return { crown, earned, short: all.size - earned, catchesLeft };
  });
}

/** Mice with attraction data somewhere, for counting a hunter's missing mice at 0 catches. */
export function huntableMice(catalog: Catalog): Set<string> {
  const types = new Set<string>();
  for (const population of catalog.populations) for (const { type } of population.mice) types.add(type);
  return types;
}
