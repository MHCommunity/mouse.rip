// Fiery Warpath planner: how many hunts and how much cheese each wave of the Marching Flame takes, from your catch
// rates, the Warpath charm you arm against each group, and the streaks those charms build.
//
// The rules come from MHWiki's Fiery Warpath page:
//
// - Waves 1 to 3 have fixed groups: 35 each of three in Wave 1, 40/40/40/45/20 in Wave 2, and 50/50/50/60/30/20 in
//   Wave 3. A catch removes that mouse from its group. The wave ends when every group is empty.
// - Catching the same mouse 3, 6, and 9 times in a row makes 2, 4, and 6 more of it retreat. Anything else (a miss,
//   a hunt that attracts nothing, or another mouse) ends the streak. The wiki lists no retreats past 9.
// - The Crimson Commander and Caravan Guard leave once fewer than 11, 19, or 27 mice are left in Waves 1, 2, and 3.
//   Catching the Commander makes as many of each group retreat as the streak was long, or 1 with no streak. Missing
//   the Caravan Guard adds 1 mouse to each group (friends hunting here can stop that; this assumes they don't).
// - Wave 4 takes 12 Theurgy Wardens before the Warmonger can be caught. Once they're caught, the Warmonger is the
//   only mouse left.
//
// Everything is an average. Each hunt carries the chance of being at each streak length, and the groups shrink by
// the expected catches and retreats, so a wave's hunts are what it takes on average, not one run of it. Attraction
// shares come from the catch rate estimator's data for the cheese and charm. When a group is empty, its share is
// split among the mice left, and so is the support mice's once they leave. The Gargantuamouse is attracted at its
// recorded average rate whatever the streak, though in the game it only shows up at a streak of 7 or more.

export type WaveNumber = 1 | 2 | 3;
export const WAVES: readonly WaveNumber[] = [1, 2, 3];

export const GROUPS = ['warriors', 'scouts', 'archers', 'cavalry', 'mages', 'artillery'] as const;
export type Group = (typeof GROUPS)[number];

export const GROUP_NAME: Record<Group, string> = {
  warriors: 'Warriors',
  scouts: 'Scouts',
  archers: 'Archers',
  cavalry: 'Cavalry',
  mages: 'Mages',
  artillery: 'Artillery',
};

/** The power type each group is weak to (MHWiki and the mice's effectiveness). */
export const GROUP_POWER: Record<Group, 'physical' | 'tactical' | 'hydro' | 'arcane'> = {
  warriors: 'physical',
  scouts: 'physical',
  archers: 'physical',
  cavalry: 'tactical',
  mages: 'hydro',
  artillery: 'arcane',
};

/** Each wave's groups: the mouse and how many of it the wave starts with (MHWiki's wave tables). */
export const WAVE_GROUPS: Record<WaveNumber, Partial<Record<Group, { mouse: string; count: number }>>> = {
  1: {
    warriors: { mouse: 'desert_warrior_weak', count: 35 },
    scouts: { mouse: 'desert_scout_weak', count: 35 },
    archers: { mouse: 'desert_archer_weak', count: 35 },
  },
  2: {
    warriors: { mouse: 'desert_warrior', count: 40 },
    scouts: { mouse: 'desert_scout', count: 40 },
    archers: { mouse: 'desert_archer', count: 40 },
    cavalry: { mouse: 'desert_cavalry', count: 45 },
    mages: { mouse: 'desert_mage', count: 20 },
  },
  3: {
    warriors: { mouse: 'desert_warrior_epic', count: 50 },
    scouts: { mouse: 'desert_scout_epic', count: 50 },
    archers: { mouse: 'desert_archer_epic', count: 50 },
    cavalry: { mouse: 'desert_cavalry_strong', count: 60 },
    mages: { mouse: 'desert_mage_strong', count: 30 },
    artillery: { mouse: 'desert_artillery', count: 20 },
  },
};

export const groupsIn = (wave: WaveNumber): Group[] => GROUPS.filter((group) => WAVE_GROUPS[wave][group]);

export const waveSize = (wave: WaveNumber) =>
  groupsIn(wave).reduce((sum, group) => sum + (WAVE_GROUPS[wave][group]?.count ?? 0), 0);

/** The support mice stay while at least this many mice are left in the wave. */
export const SUPPORT_UNTIL: Record<WaveNumber, number> = { 1: 11, 2: 19, 3: 27 };

export const COMMANDER = 'desert_general';
export const CARAVAN_GUARD = 'desert_supply';
export const GARGANTUA = 'desert_beast';
export const WARDEN = 'desert_elite_gaurd';
export const WARMONGER = 'desert_boss';
export const WARDENS_TO_CATCH = 12;

export type CharmTier = 'none' | 'warpath' | 'super';

/** The Warpath charm for each group. Artillery has none. */
export const GROUP_CHARMS: Partial<Record<Group, Record<Exclude<CharmTier, 'none'>, string>>> = {
  warriors: { warpath: 'flame_march_warrior_trinket', super: 'super_flame_march_warrior_trinket' },
  scouts: { warpath: 'flame_march_scout_trinket', super: 'super_flame_march_scout_trinket' },
  archers: { warpath: 'flame_march_archer_trinket', super: 'super_flame_march_archer_trinket' },
  cavalry: { warpath: 'flame_march_cavalry_trinket', super: 'super_flame_march_cavalry_trinket' },
  mages: { warpath: 'flame_march_mage_trinket', super: 'super_flame_march_mage_trinket' },
};
export const COMMANDER_CHARM = 'flame_march_general_trinket';
export const SUPER_COMMANDER_CHARM = 'super_flame_march_general_trinket';

/** The charm type for a group at a tier, or '' for no charm. */
export function charmFor(group: Group, tier: CharmTier): string {
  if (tier === 'none') return '';
  return GROUP_CHARMS[group]?.[tier] ?? '';
}

/** Longest streak tracked. Past 9 a catch adds no retreats, so 9 stands for 9 or more. */
export const MAX_STREAK = 9;

/** Extra mice of the streak's type that retreat on the catch that brings the streak to `streak`. */
export function streakBonus(streak: number): number {
  return streak === 3 ? 2 : streak === 6 ? 4 : streak === 9 ? 6 : 0;
}

/** Mice a streak of `length` catches removes in all: the catches and the retreats they set off. */
export function streakRemoved(length: number): number {
  let removed = 0;
  for (let n = 1; n <= length; n++) removed += 1 + streakBonus(n);
  return removed;
}

/**
 * Mice of the target group removed a hunt once streaks settle, when each hunt catches it with chance `p`: the catch
 * itself, plus the retreats at 3, 6, and 9 weighted by how often a streak is at 2, 5, or 8 when the next catch comes.
 */
export function streakValue(p: number): number {
  if (!(p > 0)) return 0;
  const q = Math.min(1, p);
  // Settled chance of being at streak s (below the cap) before a hunt: (1 - q) q^s.
  const at = (s: number) => (1 - q) * q ** s;
  return q * (1 + 2 * at(2) + 4 * at(5) + 6 * at(8));
}

/** One mouse in a hunt's population: percent of hunts that attract it, and its catch rate (0–1). */
export interface MouseOdds {
  type: string;
  /** Share of hunts, 0–1. */
  attraction: number;
  catchRate: number;
}

export interface HuntOdds {
  mice: MouseOdds[];
  /** The charm the population was recorded with, '-' for none; differs from the charm armed when it has no data. */
  charm: string;
}

/** A setup's odds from the catch rate estimate. */
export function oddsFromEstimate(result: {
  population: { charm: string };
  mice: { type: string; attraction: number; catchRate: number }[];
}): HuntOdds {
  return {
    charm: result.population.charm,
    mice: result.mice.map((mouse) => ({
      type: mouse.type,
      attraction: mouse.attraction / 100,
      catchRate: mouse.catchRate,
    })),
  };
}

/**
 * The same hunt with only the mice in `present`: the total attraction stays and the shares of the mice left are
 * scaled up to fill it.
 */
export function narrow(odds: HuntOdds, present: (type: string) => boolean): MouseOdds[] {
  const total = odds.mice.reduce((sum, mouse) => sum + mouse.attraction, 0);
  const kept = odds.mice.filter((mouse) => present(mouse.type));
  const share = kept.reduce((sum, mouse) => sum + mouse.attraction, 0);
  if (share <= 0) return [];
  return kept.map((mouse) => ({ ...mouse, attraction: (mouse.attraction / share) * total }));
}

export interface WaveInput {
  wave: WaveNumber;
  /** Groups in the order they're hunted down. Groups not listed are hunted last, in the wave's order. */
  order?: Group[];
  /** The hunt while targeting `group`: its charm and weapon. Undefined when there's no trap or no data. */
  oddsFor: (group: Group) => HuntOdds | undefined;
  /**
   * Arm the Super Warpath Commander's Charm once a streak reaches this length, while the support mice are still
   * around. Its odds are with the weapon for the group being targeted.
   */
  commander?: { streak: number; oddsFor: (group: Group) => HuntOdds | undefined };
  /** Count Caravan Guard reinforcements. On by default. */
  reinforcements?: boolean;
}

export interface GroupResult {
  group: Group;
  mouse: string;
  start: number;
  /** Hunts spent targeting this group. */
  hunts: number;
  /** Catch rate of the targeted mouse when it's attracted, at the start of its hunts. */
  catchRate: number;
  /** Chance a hunt catches the targeted mouse, at the start of its hunts. */
  catchPerHunt: number;
}

export interface WaveResult {
  wave: WaveNumber;
  hunts: number;
  /** Pieces of cheese, one for each hunt that attracts a mouse. */
  cheese: number;
  groups: GroupResult[];
  /** Expected catches by mouse type. */
  catches: Record<string, number>;
  /** Expected charms used, by type: a Warpath charm goes when it attracts its group, a Commander's Charm its mouse. */
  charms: Record<string, number>;
  /** Mice removed by streak retreats and by Crimson Commander catches, and added by missed Caravan Guards. */
  streakRetreats: number;
  commanderRetreats: number;
  reinforcements: number;
  /** A group the plan can't clear: nothing catches it, or more arrive than leave. */
  stalled?: Group;
}

/** A wave longer than this is stalled. The longest real wave takes a few hundred hunts. */
export const MAX_WAVE_HUNTS = 20_000;
const EMPTY = 1e-9;

const blankStreak = () => Array.from({ length: MAX_STREAK + 1 }, () => 0);

export function huntOrder(wave: WaveNumber, order: Group[] = []): Group[] {
  const groups = groupsIn(wave);
  const listed = order.filter((group, i) => groups.includes(group) && order.indexOf(group) === i);
  return [...listed, ...groups.filter((group) => !listed.includes(group))];
}

/** Waves 1 to 3, hunted down one group at a time with each group's own charm. */
export function runWave(input: WaveInput): WaveResult {
  const { wave } = input;
  const reinforce = input.reinforcements ?? true;
  const groups = groupsIn(wave);
  const mouseGroup = new Map<string, Group>(groups.map((group) => [WAVE_GROUPS[wave][group]!.mouse, group]));
  const counts = Object.fromEntries(groups.map((group) => [group, WAVE_GROUPS[wave][group]!.count])) as Record<
    Group,
    number
  >;
  const result: WaveResult = {
    wave,
    hunts: 0,
    cheese: 0,
    groups: [],
    catches: {},
    charms: {},
    streakRetreats: 0,
    commanderRetreats: 0,
    reinforcements: 0,
  };
  const add = (record: Record<string, number>, key: string, amount: number) => {
    if (amount > 0) record[key] = (record[key] ?? 0) + amount;
  };
  const remaining = () => groups.reduce((sum, group) => sum + counts[group], 0);

  for (const target of huntOrder(wave, input.order)) {
    const targetMouse = WAVE_GROUPS[wave][target]!.mouse;
    const row: GroupResult = {
      group: target,
      mouse: targetMouse,
      start: counts[target],
      hunts: 0,
      catchRate: 0,
      catchPerHunt: 0,
    };
    result.groups.push(row);
    if (counts[target] <= EMPTY) continue;

    const base = input.oddsFor(target);
    const commander = input.commander && input.commander.oddsFor(target);
    const charm = base?.charm && base.charm !== '-' ? base.charm : '';
    let streak = blankStreak();
    streak[0] = 1;
    let first = true;

    while (counts[target] > EMPTY) {
      if (!base || result.hunts >= MAX_WAVE_HUNTS) {
        result.stalled = target;
        return result;
      }
      const support = remaining() >= SUPPORT_UNTIL[wave];
      const present = (type: string) => {
        const group = mouseGroup.get(type);
        if (group) return counts[group] > EMPTY;
        if (type === COMMANDER || type === CARAVAN_GUARD) return support;
        return true;
      };
      const plain = narrow(base, present);
      const withCommander = commander && support ? narrow(commander, present) : undefined;
      if (first) {
        const mouse = plain.find((entry) => entry.type === targetMouse);
        row.catchRate = mouse?.catchRate ?? 0;
        row.catchPerHunt = mouse ? mouse.attraction * mouse.catchRate : 0;
        first = false;
      }

      const next = blankStreak();
      const delta = Object.fromEntries(groups.map((group) => [group, 0])) as Record<Group, number>;
      const alive = groups.filter((group) => counts[group] > EMPTY);
      let removedFromTarget = 0;
      for (let s = 0; s <= MAX_STREAK; s++) {
        const chance = streak[s];
        if (chance <= 0) continue;
        const armCommander = withCommander && input.commander && s >= input.commander.streak;
        const mice = armCommander ? withCommander : plain;
        let attracted = 0;
        for (const mouse of mice) {
          const attract = chance * mouse.attraction;
          const caught = attract * mouse.catchRate;
          const missed = attract - caught;
          attracted += attract;
          result.cheese += attract;
          const group = mouseGroup.get(mouse.type);
          if (mouse.type === targetMouse) {
            if (!armCommander && charm) add(result.charms, charm, attract);
            const up = Math.min(MAX_STREAK, s + 1);
            next[up] += caught;
            next[0] += missed;
            const bonus = s + 1 <= MAX_STREAK ? streakBonus(s + 1) : 0;
            removedFromTarget += caught * (1 + bonus);
            result.streakRetreats += caught * bonus;
            add(result.catches, mouse.type, caught);
            continue;
          }
          next[0] += attract;
          add(result.catches, mouse.type, caught);
          if (group) {
            delta[group] -= caught;
          } else if (mouse.type === COMMANDER) {
            if (armCommander) add(result.charms, SUPER_COMMANDER_CHARM, attract);
            const each = Math.max(s, 1);
            for (const g of alive) delta[g] -= caught * each;
            result.commanderRetreats += caught * each * alive.length;
          } else if (mouse.type === CARAVAN_GUARD && reinforce) {
            for (const g of alive) delta[g] += missed;
            result.reinforcements += missed * alive.length;
          }
        }
        next[0] += Math.max(0, chance - attracted);
      }
      delta[target] -= removedFromTarget;
      let moved = 0;
      for (const group of groups) {
        const before = counts[group];
        counts[group] = Math.max(0, before + delta[group]);
        moved += Math.abs(counts[group] - before);
      }
      if (moved <= EMPTY) {
        result.stalled = target;
        return result;
      }
      streak = next;
      result.hunts += 1;
      row.hunts += 1;
    }
  }
  return result;
}

export interface WaveFourResult {
  /** Hunts to catch the 12 Theurgy Wardens, then the Warmonger on its own. */
  wardenHunts: number;
  warmongerHunts: number;
  hunts: number;
  cheese: number;
  wardenCatchRate: number;
  warmongerCatchRate: number;
  stalled?: 'warden' | 'warmonger';
}

/**
 * Wave 4: `guarded` is the hunt while the Wardens stand (the Warmonger can't be caught), `open` the hunt once they're
 * caught, which only the Warmonger is left to answer.
 */
export function runWaveFour(guarded: HuntOdds, open: HuntOdds, wardens = WARDENS_TO_CATCH): WaveFourResult {
  const attraction = (odds: HuntOdds) => odds.mice.reduce((sum, mouse) => sum + mouse.attraction, 0);
  const warden = guarded.mice.find((mouse) => mouse.type === WARDEN);
  const boss = open.mice.find((mouse) => mouse.type === WARMONGER);
  const wardenPerHunt = warden ? warden.attraction * warden.catchRate : 0;
  // With the Wardens gone the Warmonger takes every attraction.
  const bossAttraction = attraction(open);
  const bossPerHunt = boss ? bossAttraction * boss.catchRate : 0;
  const result: WaveFourResult = {
    wardenHunts: 0,
    warmongerHunts: 0,
    hunts: 0,
    cheese: 0,
    wardenCatchRate: warden?.catchRate ?? 0,
    warmongerCatchRate: boss?.catchRate ?? 0,
  };
  if (!(wardenPerHunt > 0)) return { ...result, stalled: 'warden' };
  result.wardenHunts = wardens / wardenPerHunt;
  if (!(bossPerHunt > 0)) return { ...result, hunts: result.wardenHunts, stalled: 'warmonger' };
  result.warmongerHunts = 1 / bossPerHunt;
  result.hunts = result.wardenHunts + result.warmongerHunts;
  result.cheese = result.wardenHunts * attraction(guarded) + result.warmongerHunts * bossAttraction;
  return result;
}

/** One catch rate for every mouse, for a quick estimate without a trap: each hunt attracts with `attraction`. */
export function flatOdds(wave: WaveNumber, catchRate: number, attraction = 1): HuntOdds {
  const groups = groupsIn(wave);
  const share = attraction / groups.length;
  return {
    charm: '-',
    mice: groups.map((group) => ({ type: WAVE_GROUPS[wave][group]!.mouse, attraction: share, catchRate })),
  };
}
