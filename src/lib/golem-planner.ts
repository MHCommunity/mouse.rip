/**
 * Snow Golem math for the Great Winter Hunt: what a golem brings back from each location at each level, what it
 * costs to build and upgrade, the reward track, and the Hailstone it takes to break the Ice Fortress shield.
 *
 * The level table, reward table, and reward track come from MHWiki's Great Winter Hunt 2026 page, by way of
 * src/data/golem-rewards.json (rebuilt by scripts/golem-rewards.ts). The Golem Workshop forge and Ice Fortress
 * shield rules aren't on the 2026 page yet, so they come from the 2025 area pages and are marked as such.
 */
import rewardData from '@/data/golem-rewards.json';

export interface GolemReward {
  type: string;
  name: string;
  quantity: number;
  /** The in-game loot preview's label, such as "Rare". Missing for entries added since it was recorded. */
  rarity?: string;
}

export interface GolemLocation {
  /** The environment id, such as `bristle_woods_rift`. */
  id: string;
  /** The site's route for it, such as `bristle-woods-rift` (`/locations/<slug>`). */
  slug: string;
  name: string;
  region: string;
  area: GolemReward[];
  hat: GolemReward[];
  scarf: GolemReward[];
}

export interface GolemLevel {
  level: number;
  /** Reinforced Ice Shards to raise a golem from the level before to this one. */
  cost: number;
  hailstone: number;
  /** Reinforced Ice Shards the golem brings back. */
  shards: number;
  /** Items this level adds to every golem's haul, on top of those from lower levels. */
  bonus: GolemReward[];
}

export interface Milestone {
  milestone: number;
  /** Golems claimed in total to reach it. */
  golems: number;
  rewards: GolemReward[];
}

export const GOLEM_DATA = rewardData as {
  event: string;
  sources: Record<'rewards' | 'levels' | 'rewardTrack' | 'rarity', string>;
  levels: GolemLevel[];
  rewardTrack: Milestone[];
  locations: GolemLocation[];
};

export const GOLEM_LOCATIONS: readonly GolemLocation[] = GOLEM_DATA.locations;
const LEVELS = GOLEM_DATA.levels;
const TABLE_LEVELS = LEVELS.length;

/** What a golem needs and does, from MHWiki's Great Winter Hunt 2026 page. */
export const GOLEM = {
  heads: 1,
  torsos: 1,
  limbs: 4,
  /** Hunts before a golem comes back. Each Festive Jingle Bell takes one off. */
  hunts: 25,
  hatSlots: 3,
  scarfSlots: 1,
  /** Winter Aura hours for claiming a golem, and for one that wore a Magical Holiday Hat. */
  auraHours: 5,
  hatAuraHours: 10,
  /** Gilded Charms for claiming a golem while a Lucky Golden Shield is active. */
  shieldGildedCharms: 3,
} as const;

/** The highest level the planner takes. The wiki's formula goes on past it, but no hunter is near. */
export const MAX_GOLEM_LEVEL = 100;

/** Golem Workshop forges, from MHWiki's Golem Workshop 2025 page. */
export const FORGE = {
  /** Hunts of progress for one part. */
  head: 12,
  torso: 12,
  limb: 6,
  /** Compressed Cinnamon each running forge uses per hunt. */
  cinnamonPerHunt: 1,
  /** Progress per hunt with Festive Spirit, instead of 1. */
  festiveSpiritProgress: 2,
} as const;

/** Golem parts in the 2025 General Store, priced in Animated Snow (MHWiki, Template:Shops/Table/GWH2025). */
export const PART_SNOW_COST = { head: 20, torso: 20, limb: 10 } as const;

/** The Ice Fortress shield, from MHWiki's Ice Fortress 2025 page. */
export const SHIELD = {
  hp: 36,
  /** Each firing cannon deals 1 damage and uses 1 Hailstone a hunt; Festive Spirit adds 1 damage. */
  maxCannons: 3,
} as const;

export const SOURCES = {
  ...GOLEM_DATA.sources,
  workshop: 'https://mhwiki.hitgrab.com/wiki/index.php/Golem_Workshop_2025',
  fortress: 'https://mhwiki.hitgrab.com/wiki/index.php/Ice_Fortress_2025',
  shop: 'https://mhwiki.hitgrab.com/wiki/index.php/Template:Shops/Table/GWH2025_General_Store',
  event: 'https://mhwiki.hitgrab.com/wiki/index.php/Great_Winter_Hunt_2026',
} as const;

const wholeLevel = (level: number) => Math.min(MAX_GOLEM_LEVEL, Math.max(1, Math.floor(level)));

/** A level's numbers. Past the wiki's table it follows the wiki's formula: 3 × n × n shards, 5 Hailstone, n shards back. */
export function levelStats(level: number): GolemLevel {
  const n = wholeLevel(level);
  if (n <= TABLE_LEVELS) return LEVELS[n - 1];
  return { level: n, cost: 3 * n * n, hailstone: 5, shards: n, bonus: [] };
}

/** Every bonus item a golem of this level brings back: its own level's and those unlocked below it. */
export function levelBonus(level: number): GolemReward[] {
  const n = wholeLevel(level);
  return LEVELS.slice(0, Math.min(n, TABLE_LEVELS)).flatMap((row) => row.bonus);
}

/** Reinforced Ice Shards to raise a golem from one level to a higher one. */
export function upgradeCost(from: number, to: number): number {
  let total = 0;
  for (let level = wholeLevel(from) + 1; level <= wholeLevel(to); level++) total += levelStats(level).cost;
  return total;
}

/** The highest level a stock of shards reaches from a level, and what that spends. */
export function affordableLevel(from: number, shards: number): { level: number; spent: number } {
  let level = wholeLevel(from);
  let spent = 0;
  while (level < MAX_GOLEM_LEVEL && spent + levelStats(level + 1).cost <= shards) {
    level++;
    spent += levelStats(level).cost;
  }
  return { level, spent };
}

export interface Parts {
  heads: number;
  torsos: number;
  limbs: number;
}

/** How many golems a set of parts builds. */
export function golemsFromParts({ heads, torsos, limbs }: Parts): number {
  return Math.max(
    0,
    Math.min(Math.floor(heads / GOLEM.heads), Math.floor(torsos / GOLEM.torsos), Math.floor(limbs / GOLEM.limbs)),
  );
}

/** The parts still missing to build a number of golems. */
export function partsShort(golems: number, owned: Parts): Parts {
  return {
    heads: Math.max(0, golems * GOLEM.heads - owned.heads),
    torsos: Math.max(0, golems * GOLEM.torsos - owned.torsos),
    limbs: Math.max(0, golems * GOLEM.limbs - owned.limbs),
  };
}

/**
 * What the Golem Workshop forges take to make some parts. The three forges run side by side, so the hunts are the
 * slowest forge's; each running forge burns Compressed Cinnamon every hunt.
 */
export function forgeCost(parts: Parts, festiveSpirit = false): { hunts: number; cinnamon: number } {
  const progress = festiveSpirit ? FORGE.festiveSpiritProgress : 1;
  const forgeHunts = [parts.heads * FORGE.head, parts.torsos * FORGE.torso, parts.limbs * FORGE.limb].map((units) =>
    Math.ceil(units / progress),
  );
  return {
    hunts: Math.max(...forgeHunts),
    cinnamon: forgeHunts.reduce((sum, hunts) => sum + hunts, 0) * FORGE.cinnamonPerHunt,
  };
}

/** Animated Snow to buy some parts at the 2025 General Store prices. */
export function snowCost(parts: Parts): number {
  return parts.heads * PART_SNOW_COST.head + parts.torsos * PART_SNOW_COST.torso + parts.limbs * PART_SNOW_COST.limb;
}

export const HAILSTONE = { type: 'hailstone_stat_item', name: 'Hailstone' } as const;
export const SHARD = { type: 'golem_upgrade_stat_item', name: 'Reinforced Ice Shard' } as const;

export type Slot = 'level' | 'area' | 'hat' | 'scarf';

export interface HaulPart {
  slot: Slot;
  /** Quantity each time the entry is rolled, or the bonus quantity. */
  quantity: number;
  /** Slots of this kind on the golem. */
  slots: number;
  /** Entries the slot picks from; 1 means every slot gives this item. */
  choices: number;
  rarity?: string;
}

export interface HaulLine {
  type: string;
  name: string;
  /** What every golem brings back for sure. */
  guaranteed: number;
  /** The most one golem can bring back, if every slot that can roll it does. */
  upTo: number;
  parts: HaulPart[];
}

export interface HaulOptions {
  hat?: boolean;
  scarf?: boolean;
}

/**
 * One golem's haul from a location at a level, item by item. Hailstone and Reinforced Ice Shards are always first.
 * The wiki gives no odds for the slots that pick between several entries, so those count toward `upTo` only.
 */
export function golemHaul(location: GolemLocation, level: number, options: HaulOptions = {}): HaulLine[] {
  const stats = levelStats(level);
  const lines = new Map<string, HaulLine>();
  const add = (reward: Pick<GolemReward, 'type' | 'name'>, part: HaulPart) => {
    const line = lines.get(reward.type) ?? { type: reward.type, name: reward.name, guaranteed: 0, upTo: 0, parts: [] };
    const most = part.quantity * part.slots;
    if (part.choices === 1) line.guaranteed += most;
    line.upTo += most;
    line.parts.push(part);
    lines.set(reward.type, line);
  };
  add(HAILSTONE, { slot: 'level', quantity: stats.hailstone, slots: 1, choices: 1 });
  add(SHARD, { slot: 'level', quantity: stats.shards, slots: 1, choices: 1 });
  for (const reward of levelBonus(level))
    add(reward, { slot: 'level', quantity: reward.quantity, slots: 1, choices: 1 });
  const slotted: [Slot, GolemReward[], number][] = [['area', location.area, wholeLevel(level)]];
  if (options.hat) slotted.push(['hat', location.hat, GOLEM.hatSlots]);
  if (options.scarf) slotted.push(['scarf', location.scarf, GOLEM.scarfSlots]);
  for (const [slot, rewards, slots] of slotted) {
    for (const reward of rewards) {
      add(reward, { slot, quantity: reward.quantity, slots, choices: rewards.length, rarity: reward.rarity });
    }
  }
  return [...lines.values()];
}

export interface BatchLine extends HaulLine {
  /** How many golems carry each part's slot: all of them, or only those in a hat or scarf. */
  golems: number[];
}

/**
 * The haul of a batch of golems to one location, `hats` of them in a Magical Holiday Hat and `scarves` in a Magical
 * Holiday Scarf. A golem can wear both, so each is held to the batch size but not to each other.
 */
export function batchHaul(
  location: GolemLocation,
  level: number,
  golems: number,
  hats: number,
  scarves: number,
): BatchLine[] {
  const worn = { level: golems, area: golems, hat: Math.min(hats, golems), scarf: Math.min(scarves, golems) };
  return golemHaul(location, level, { hat: worn.hat > 0, scarf: worn.scarf > 0 }).map((line) => {
    const carriers = line.parts.map((part) => worn[part.slot]);
    const total = (fixedOnly: boolean) =>
      line.parts.reduce(
        (sum, part, index) =>
          fixedOnly && part.choices !== 1 ? sum : sum + part.quantity * part.slots * carriers[index],
        0,
      );
    return { ...line, guaranteed: total(true), upTo: total(false), golems: carriers };
  });
}

/** Golems to send for a quantity of an item that each golem brings back `perGolem` of. */
export function golemsFor(wanted: number, perGolem: number): number | undefined {
  if (wanted <= 0) return 0;
  if (perGolem <= 0) return undefined;
  return Math.ceil(wanted / perGolem);
}

/** Every location whose golem rewards include an item, with what each slot there gives. */
export function locationsWithItem(type: string): { location: GolemLocation; slots: HaulPart[] }[] {
  return GOLEM_LOCATIONS.flatMap((location) => {
    const slots: HaulPart[] = (['area', 'hat', 'scarf'] as const).flatMap((slot) =>
      location[slot]
        .filter((reward) => reward.type === type)
        .map((reward) => ({
          slot,
          quantity: reward.quantity,
          slots: slot === 'hat' ? GOLEM.hatSlots : slot === 'scarf' ? GOLEM.scarfSlots : 1,
          choices: location[slot].length,
          rarity: reward.rarity,
        })),
    );
    return slots.length ? [{ location, slots }] : [];
  });
}

/** Every item a golem can bring back from any location or level, by type, sorted by name. */
export function golemItems(): { type: string; name: string }[] {
  const items = new Map<string, string>();
  for (const reward of [HAILSTONE, SHARD, ...LEVELS.flatMap((row) => row.bonus)]) items.set(reward.type, reward.name);
  for (const location of GOLEM_LOCATIONS) {
    for (const reward of [...location.area, ...location.hat, ...location.scarf]) items.set(reward.type, reward.name);
  }
  return [...items].map(([type, name]) => ({ type, name })).sort((a, b) => a.name.localeCompare(b.name));
}

export type MilestoneStatus = 'claimed' | 'reached' | 'ahead';

/** The reward track against golems claimed so far and the golems about to be sent. */
export function rewardTrack(
  claimed: number,
  sending: number,
): (Milestone & { status: MilestoneStatus; golemsToGo: number })[] {
  return GOLEM_DATA.rewardTrack.map((milestone) => ({
    ...milestone,
    status: milestone.golems <= claimed ? 'claimed' : milestone.golems <= claimed + sending ? 'reached' : 'ahead',
    golemsToGo: Math.max(0, milestone.golems - claimed),
  }));
}

/** Hunts and Hailstone to break the Ice Fortress shield once, with some cannons firing. */
export function shieldBreak(cannons: number, festiveSpirit = false): { hunts: number; hailstone: number } {
  const firing = Math.min(SHIELD.maxCannons, Math.max(1, Math.floor(cannons)));
  const hunts = Math.ceil(SHIELD.hp / (firing + (festiveSpirit ? 1 : 0)));
  return { hunts, hailstone: hunts * firing };
}

/** Winter Aura hours for claiming some golems, of which `hats` wore a Magical Holiday Hat. */
export function auraHours(golems: number, hats: number): number {
  const withHat = Math.min(golems, hats);
  return withHat * GOLEM.hatAuraHours + (golems - withHat) * GOLEM.auraHours;
}
