// Sunken City dive planner: how deep a dive goes on the Oxygen Canisters you bring, how many hunts that is, and the
// treasure it brings up, from your catch rates and the charms you arm while travelling and while stopping in a zone.
//
// The rules come from MHWiki's Sunken City and charm pages:
//
// - A dive costs 10 Oxygen Canisters to start and 1 a hunt after that. It ends when the canisters run out.
// - A catch moves you 30 m, or 10 m with any anchor charm and 500 m with a Water Jet or Smart Water Jet Charm. A
//   missed catch moves you 10 m. A hunt that attracts nothing doesn't move you.
// - Zones are drawn at random as the dive goes, each a multiple of 250 m long. Which zones can come up depends on the
//   depth: 0 to 2,000 m, 2,000 to 10,000 m, and past 10,000 m, with Oxygen Streams from 2,000 to 15,000 m, Deep
//   Oxygen Streams past 15,000 m, and the Lair of the Ancients and Magma Flow past 25,000 m.
// - The Oxygen Burst Charm makes a mouse that drops Oxygen Canisters drop one more. The Golden Anchor Charm does the
//   same for Sand Dollars. The Ultimate Anchor Charm catches every mouse it attracts.
//
// The game doesn't say how often each zone comes up or how long zones run, so every zone open at a depth is counted
// as equally common there. Each zone's share of the distance is the same, so the slower zones take more of the hunts.
// Loot per catch comes from MHCT for each zone and depth band, without the Golden Anchor and Oxygen Burst catches,
// whose extra drops are added here.

export const DIVE_COST = 10;
export const CATCH_METRES = 30;
export const ANCHOR_METRES = 10;
export const JET_METRES = 500;
export const MISS_METRES = 10;
/** Zones are multiples of this long. */
export const ZONE_STEP = 250;

export const WATER_JETS = new Set(['water_jet_trinket', 'smart_water_jet_trinket']);
export const BRILLIANT_WATER_JET = 'brilliant_water_jet_trinket';
export const ANCHORS = new Set([
  'anchor_trinket',
  'festive_anchor_trinket',
  'golden_anchor_trinket',
  'spiked_anchor_trinket',
  'ultimate_anchoring_trinket',
]);
export const GOLDEN_ANCHOR = 'golden_anchor_trinket';
export const ULTIMATE_ANCHOR = 'ultimate_anchoring_trinket';
export const OXYGEN_BURST = 'oxygen_burst_trinket';
export const OXYGEN = 'oxygen_stat_item';
export const SAND_DOLLAR = 'sand_dollar_stat_item';

/** Metres a catch moves you with `charm` armed, or undefined for the Brilliant Water Jet, which goes to the zone's end. */
export function catchMetres(charm: string): number | undefined {
  if (charm === BRILLIANT_WATER_JET) return undefined;
  if (WATER_JETS.has(charm)) return JET_METRES;
  if (ANCHORS.has(charm)) return ANCHOR_METRES;
  return CATCH_METRES;
}

export type ZoneType =
  | 'default'
  | 'barnacle'
  | 'scale'
  | 'coral'
  | 'treasure'
  | 'danger'
  | 'oxygen'
  | 'ancients'
  | 'magma';

export const ZONE_TYPES: readonly ZoneType[] = [
  'default',
  'barnacle',
  'scale',
  'coral',
  'treasure',
  'danger',
  'oxygen',
  'ancients',
  'magma',
];

export const ZONE_TYPE_NAME: Record<ZoneType, string> = {
  default: 'Default zones',
  barnacle: 'Barnacle zones',
  scale: 'Scale zones',
  coral: 'Coral zones',
  treasure: 'Treasure zones',
  danger: 'Danger zones',
  oxygen: 'Oxygen Streams',
  ancients: 'Lair of the Ancients',
  magma: 'Magma Flow',
};

export interface Zone {
  /** The zone's name, which is its stage in the catch rate data. */
  stage: string;
  type: ZoneType;
  /** Depths it can come up at, in metres; `to` is exclusive. */
  from: number;
  to: number;
}

const DEEP = Number.POSITIVE_INFINITY;
const zone = (stage: string, type: ZoneType, from: number, to: number): Zone => ({ stage, type, from, to });

/** MHWiki's Dive Zones table. */
export const ZONES: readonly Zone[] = [
  zone('Shallow Shoals', 'default', 0, 2000),
  zone('Sea Floor', 'default', 2000, 10000),
  zone('Murky Depths', 'default', 10000, DEEP),
  zone('Rocky Outcrop', 'barnacle', 0, 2000),
  zone('Shipwreck', 'barnacle', 2000, 10000),
  zone('Haunted Shipwreck', 'barnacle', 10000, DEEP),
  zone('School of Mice', 'scale', 0, 2000),
  zone('Mermouse Den', 'scale', 2000, 10000),
  zone('Lost Ruins', 'scale', 10000, DEEP),
  zone('Coral Reef', 'coral', 0, 2000),
  zone('Coral Garden', 'coral', 2000, 10000),
  zone('Coral Castle', 'coral', 10000, DEEP),
  zone('Sand Dollar Sea Bar', 'treasure', 0, 2000),
  zone('Pearl Patch', 'treasure', 2000, 10000),
  zone('Sunken Treasure', 'treasure', 10000, DEEP),
  zone('Feeding Grounds', 'danger', 0, 2000),
  zone('Carnivore Cove', 'danger', 2000, 10000),
  zone('Monster Trench', 'danger', 10000, DEEP),
  zone('Oxygen Stream', 'oxygen', 2000, 15000),
  zone('Deep Oxygen Stream', 'oxygen', 15000, DEEP),
  zone('Lair of the Ancients', 'ancients', 25000, DEEP),
  zone('Magma Flow', 'magma', 25000, DEEP),
];

export interface Band {
  from: number;
  to: number;
  /** How MHCT names the band in its stages, such as "Coral Castle 10-15km". */
  key: string;
}

export const BANDS: readonly Band[] = [
  { from: 0, to: 2000, key: '0-2km' },
  { from: 2000, to: 10000, key: '2-10km' },
  { from: 10000, to: 15000, key: '10-15km' },
  { from: 15000, to: 25000, key: '15-25km' },
  { from: 25000, to: DEEP, key: '25km+' },
];

export const zonesIn = (band: Band) => ZONES.filter((z) => z.from <= band.from && z.to >= band.to);

export const bandOf = (mhctStage: string) => BANDS.find((band) => mhctStage.endsWith(' ' + band.key));

/** Loot per catch: each item's average drops and the share of catches that drop it. */
export type LootPerCatch = Record<string, { perCatch: number; chance: number }>;

/** Loot per catch by zone and band key, with "all" for the zone over every band. */
export type ZoneLoot = Record<string, Record<string, LootPerCatch>>;

/** One zone hunted with one charm. */
export interface ZoneOdds {
  /** Share of hunts that attract a mouse, 0–1. */
  attraction: number;
  /** Share of hunts that catch one, 0–1. */
  catches: number;
}

export interface ZoneHunt {
  zone: Zone;
  charm: string;
  attraction: number;
  catches: number;
  /** Undefined with the Brilliant Water Jet. */
  metresPerHunt: number | undefined;
  /** Canisters a hunt brings in, Oxygen Burst included. */
  oxygenPerHunt: number;
  /** Loot a hunt brings in, by item, Golden Anchor and Oxygen Burst included. */
  lootPerHunt: Record<string, number>;
}

export function metresPerHunt(odds: ZoneOdds, charm: string): number | undefined {
  const metres = catchMetres(charm);
  if (metres === undefined) return undefined;
  return odds.catches * metres + Math.max(0, odds.attraction - odds.catches) * MISS_METRES;
}

/** Loot per catch with `charm`'s extra drops: one more canister or Sand Dollar whenever a mouse drops some. */
export function withCharm(loot: LootPerCatch, charm: string): LootPerCatch {
  const extra = charm === OXYGEN_BURST ? OXYGEN : charm === GOLDEN_ANCHOR ? SAND_DOLLAR : undefined;
  if (!extra || !loot[extra]) return loot;
  return { ...loot, [extra]: { ...loot[extra], perCatch: loot[extra].perCatch + loot[extra].chance } };
}

export function zoneHunt(zone: Zone, charm: string, odds: ZoneOdds, loot: LootPerCatch): ZoneHunt {
  const drops = withCharm(loot, charm);
  const lootPerHunt = Object.fromEntries(
    Object.entries(drops).map(([item, { perCatch }]) => [item, perCatch * odds.catches]),
  );
  return {
    zone,
    charm,
    attraction: odds.attraction,
    catches: odds.catches,
    metresPerHunt: metresPerHunt(odds, charm),
    oxygenPerHunt: lootPerHunt[OXYGEN] ?? 0,
    lootPerHunt,
  };
}

export interface BandRates {
  band: Band;
  /** Hunts for each metre, averaged over the band's zones by distance. */
  huntsPerMetre: number;
  /** Canisters brought in for each metre. */
  oxygenPerMetre: number;
  lootPerMetre: Record<string, number>;
  /** Charms used up for each metre, by type. */
  charmsPerMetre: Record<string, number>;
}

/**
 * A band's rates with its zones equally common by distance: a metre in a zone takes 1 / (metres a hunt) hunts, so
 * the band's hunts for each metre are the zones' average of that. Undefined when a zone can't be crossed.
 */
export function bandRates(band: Band, hunts: readonly ZoneHunt[]): BandRates | undefined {
  if (hunts.length === 0) return undefined;
  const share = 1 / hunts.length;
  const rates: BandRates = { band, huntsPerMetre: 0, oxygenPerMetre: 0, lootPerMetre: {}, charmsPerMetre: {} };
  for (const hunt of hunts) {
    if (!hunt.metresPerHunt || !(hunt.metresPerHunt > 0)) return undefined;
    const perMetre = share / hunt.metresPerHunt;
    rates.huntsPerMetre += perMetre;
    rates.oxygenPerMetre += perMetre * hunt.oxygenPerHunt;
    for (const [item, amount] of Object.entries(hunt.lootPerHunt)) {
      rates.lootPerMetre[item] = (rates.lootPerMetre[item] ?? 0) + perMetre * amount;
    }
    const used = charmsPerHunt(hunt);
    if (used > 0) rates.charmsPerMetre[hunt.charm] = (rates.charmsPerMetre[hunt.charm] ?? 0) + perMetre * used;
  }
  return rates;
}

/**
 * Charms a hunt uses up: a Water Jet on a catch, an anchor on any mouse it attracts. Other charms aren't counted,
 * and the Ultimate Anchor Charm is sometimes kept, so its count is the most it could use.
 */
export function charmsPerHunt(hunt: Pick<ZoneHunt, 'charm' | 'attraction' | 'catches'>): number {
  if (WATER_JETS.has(hunt.charm)) return hunt.catches;
  if (ANCHORS.has(hunt.charm)) return hunt.attraction;
  return 0;
}

export interface BandResult {
  band: Band;
  metres: number;
  hunts: number;
}

export interface Dive {
  /** Metres reached; infinite when more canisters come in than the dive uses. */
  depth: number;
  hunts: number;
  /** Canisters brought in on the way. */
  oxygenFound: number;
  loot: Record<string, number>;
  charms: Record<string, number>;
  bands: BandResult[];
  /** The dive never runs out of oxygen. */
  endless: boolean;
  /** Fewer than 10 canisters, so the dive can't start. */
  tooFew: boolean;
}

/** A dive on `canisters` Oxygen Canisters, band by band until they run out. `rates` covers the bands in order. */
export function dive(canisters: number, rates: readonly BandRates[]): Dive {
  const result: Dive = {
    depth: 0,
    hunts: 0,
    oxygenFound: 0,
    loot: {},
    charms: {},
    bands: [],
    endless: false,
    tooFew: canisters < DIVE_COST,
  };
  if (result.tooFew) return result;
  let oxygen = canisters - DIVE_COST;
  for (const rate of rates) {
    if (oxygen <= 0) break;
    const length = rate.band.to - rate.band.from;
    const net = rate.huntsPerMetre - rate.oxygenPerMetre;
    const metres = net > 0 ? Math.min(length, oxygen / net) : length;
    if (!Number.isFinite(metres)) {
      result.endless = true;
      result.depth = Number.POSITIVE_INFINITY;
      return result;
    }
    const hunts = metres * rate.huntsPerMetre;
    result.bands.push({ band: rate.band, metres, hunts });
    result.depth += metres;
    result.hunts += hunts;
    result.oxygenFound += metres * rate.oxygenPerMetre;
    for (const [item, perMetre] of Object.entries(rate.lootPerMetre)) {
      result.loot[item] = (result.loot[item] ?? 0) + perMetre * metres;
    }
    for (const [charm, perMetre] of Object.entries(rate.charmsPerMetre)) {
      result.charms[charm] = (result.charms[charm] ?? 0) + perMetre * metres;
    }
    oxygen -= metres * net;
  }
  return result;
}

/** Hunts to cross one 250 m stretch of a zone, or undefined when the zone can't be crossed. */
export function huntsPerStep(hunt: Pick<ZoneHunt, 'metresPerHunt'>): number | undefined {
  return hunt.metresPerHunt && hunt.metresPerHunt > 0 ? ZONE_STEP / hunt.metresPerHunt : undefined;
}

/** A dive with one catch rate everywhere and no canisters found, for a quick estimate without a trap. */
export function flatDive(canisters: number, catchRate: number, charm = '', attraction = 1) {
  if (canisters < DIVE_COST) return { depth: 0, hunts: 0 };
  const perHunt = metresPerHunt({ attraction, catches: attraction * catchRate }, charm) ?? 0;
  const hunts = canisters - DIVE_COST;
  return { depth: hunts * perHunt, hunts };
}

/** The items the treasure table lists, in this order. */
export const TREASURE = [
  { type: 'barnacle_crafting_item', name: 'Barnacle' },
  { type: 'damaged_coral_crafting_item', name: 'Damaged Coral Fragment' },
  { type: 'mouse_scale_crafting_item', name: 'Mouse Scale' },
  { type: 'sand_dollar_stat_item', name: 'Sand Dollar' },
  { type: 'brined_curd_crafting_item', name: 'Brined Curd' },
  { type: 'oxygen_stat_item', name: 'Oxygen Canister' },
  { type: 'anchor_trinket', name: 'Empowered Anchor Charm' },
  { type: 'predatory_processor_crafting_item', name: 'Predatory Processor' },
  { type: 'black_pearl_collectible', name: 'Black Pearl' },
  { type: 'corrupt_trident_collectible', name: 'Corrupt Trident' },
  { type: 'dinglehopper_collectible', name: 'Dinglehopper' },
] as const;
