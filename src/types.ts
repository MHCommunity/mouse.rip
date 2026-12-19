import { z } from 'zod';

export const ResourceSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  url: z.string(),
  source: z.string().optional(),
  sourceUrl: z.string().optional(),
  category: z.string(),
  locations: z.array(z.string()).optional(),
  priority: z.number().optional(),
  highlight: z.boolean().optional(),
  tags: z.array(z.string()).optional(),
  /** Guides only: who wrote it, as the guide itself credits them. */
  authors: z.array(z.string()).optional(),
  /** Guides only: who wrote the guide this one was rewritten from. Shown as "Originally by" in place of a byline. */
  originalAuthors: z.array(z.string()).optional(),
  /** Guides only: when the guide went up on mouse.rip (YYYY-MM-DD). */
  published: z.string().optional(),
  /** Guides only: when the guide was last updated (YYYY-MM or YYYY-MM-DD): the date it states, else a best guess. */
  updated: z.string().optional(),
  /** Userscripts only: MouseHunt Improved has the same feature built in. */
  mhImproved: z.boolean().optional(),
  /** Extensions only: store pages to install from, as { browser: 'Chrome', url }. */
  install: z.array(z.object({ browser: z.string(), url: z.string() })).optional(),
});
export type Resource = z.infer<typeof ResourceSchema>;

export const LocationSchema = z.object({
  id: z.string(),
  name: z.string(),
});
export type Location = z.infer<typeof LocationSchema>;

export const LocationRegionSchema = z.object({
  id: z.string(),
  name: z.string(),
  locations: z.array(LocationSchema),
});
export type LocationRegion = z.infer<typeof LocationRegionSchema>;

export const EnvironmentSchema = z.object({
  id: z.string(),
  /** Upstream environment ID when `id` is the site's public route slug. */
  environmentId: z.string().optional(),
  name: z.string().optional(),
  article: z.string().optional(),
  description: z.string().optional(),
  image: z.string().optional(),
  headerImage: z.string().optional(),
  region: z.string().optional(),
  title: z.string().optional(),
  order: z.number().optional(),
});
export type Environment = z.infer<typeof EnvironmentSchema>;

export interface Title {
  id: string;
  order: number;
  icon: string;
  name: string;
  name_female?: string;
  name_male?: string;
}

export interface TrapEffectItem {
  id: number;
  type: string;
  name: string;
}

export interface TrapEffect {
  name: string;
  effect: string;
  /** The items the sheet's name covers, matched by api.mouse.rip. */
  items: TrapEffectItem[];
}

export interface TrapEffectLocation {
  region: string;
  location: string;
  /** The environment's type, or null for the "Everywhere" and event rows. */
  location_type: string | null;
  effects: TrapEffect[];
}

export type RelicHunterHints = Record<string, string[]>;

export const MouseSchema = z.object({
  id: z.number(),
  type: z.string(),
  name: z.string(),
  abbreviated_name: z.string().optional(),
  description: z.string(),
  points: z.number(),
  points_formatted: z.string(),
  gold: z.number(),
  gold_formatted: z.string(),
  group: z.string(),
  subgroup: z.string().optional(),
  images: z
    .object({
      thumbnail: z.string().optional(),
      silhouette_thumbnail: z.string().optional(),
      small: z.string().optional(),
      medium: z.string().optional(),
      silhouette_medium: z.string().optional(),
      large: z.string().optional(),
      silhouette_large: z.string().optional(),
      square: z.string().optional(),
      is_landscape: z.boolean().optional(),
    })
    .optional(),
  weaknesses: z
    .object({
      effective: z.array(z.string()).optional(),
    })
    .optional(),
  minlucks: z.object({
    arcane: z.number().optional(),
    draconic: z.number().optional(),
    forgotten: z.number().optional(),
    hydro: z.number().optional(),
    physical: z.number().optional(),
    shadow: z.number().optional(),
    tactical: z.number().optional(),
    law: z.number().optional(),
    rift: z.number().optional(),
  }),
  wisdom: z.number(),
  effectivenesses: z
    .object({
      power: z.number().optional(),
      arcane: z.number().optional(),
      draconic: z.number().optional(),
      forgotten: z.number().optional(),
      hydro: z.number().optional(),
      physical: z.number().optional(),
      shadow: z.number().optional(),
      tactical: z.number().optional(),
      law: z.number().optional(),
      rift: z.number().optional(),
    })
    .optional(),
});
export type Mouse = z.infer<typeof MouseSchema>;

/** Slim subset of Mouse shipped to the client (site search, minlucks table). */
export type SlimMouse = Pick<Mouse, 'id' | 'type' | 'name' | 'abbreviated_name' | 'group' | 'subgroup' | 'minlucks'>;

export interface GeneratedItem {
  id: number;
  type: string;
  name: string;
  group: string;
  classification: string;
  description: string;
  is_tradable: boolean;
  is_givable: boolean;
  is_limited_edition?: boolean;
  tags?: string[];
  images: {
    trap?: boolean;
    large?: boolean;
  };
}

export interface GameItemStats {
  power_type?: string;
  has_power?: boolean;
  power?: number;
  power_formatted?: string;
  has_power_bonus?: boolean;
  power_bonus?: number;
  power_bonus_formatted?: string;
  has_attraction_bonus?: boolean;
  attraction_bonus?: number;
  attraction_bonus_formatted?: string;
  has_luck?: boolean;
  luck?: number;
  luck_formatted?: string;
  has_cheese_effect?: boolean;
  cheese_effect?: string;
  has_skins?: boolean;
  skins?: string[];
  has_min_title?: boolean;
  min_title?: string;
  has_min_points?: boolean;
  min_points?: number;
  min_points_formatted?: string;
}

export interface GameItemImages {
  thumbnail?: string;
  large?: string;
  thumbnail_large?: string;
  gray?: string;
  transparent?: string;
  transparent_large?: string;
  best?: string;
  trap?: string;
}

export interface GameItem {
  required_title?: string;
  status?: string;
  id: number;
  type: string;
  name: string;
  description?: string;
  obtain_hint?: string;
  classification: string;
  tags?: string[];
  environment?: string[];
  images?: GameItemImages;
  is_limited_edition?: boolean;
  is_givable?: boolean;
  is_tradable?: boolean;
  is_convertible?: boolean;
  is_smashable?: boolean;
  parts?: Record<string, number>;
  is_potion?: boolean;
  is_skin?: boolean;
  skin_weapon_name?: string;
  is_charm?: boolean;
  is_quantity_limited?: boolean;
  is_airship_part?: boolean;
  quantity_limit?: number;
  has_stats?: GameItemStats | false;
}

export interface MiceGroup {
  id: string;
  name: string;
  display_order: number;
  description_short: string;
  description: string;
  banner: string;
  mouse_ids: number[];
}

export interface GeneratedMouse {
  id: number;
  type: string;
  name: string;
  description: string;
  points: number;
  gold: number;
  wisdom: number;
  group: string;
  subgroup?: string;
  images: {
    large: string;
    is_landscape?: boolean;
  };
  weaknesses?: {
    effective?: string[];
  };
  minlucks?: Record<string, number>;
}

export interface MiceRegion {
  id: string;
  name: string;
  mouse_ids: number[];
}

export interface EnvironmentEvent {
  id: string;
  name: string;
}

export interface AttractionRate {
  [environmentId: string]: Record<string, unknown>;
}

export interface MapData {
  type: string;
  maps: Array<{
    map: string;
    rate: number;
  }>;
}

/** A scroll case, the map it opens into, and the treasure chests that map awards. */
export interface MapRelation {
  scrollCase: { id: number; type: string; name: string };
  map: { name: string; mhctId: number };
  chests: { id: number; type: string; name: string; rare: boolean }[];
}

/** A convertible an item can come out of, linked when we have a page for it. */
export interface FoundInConvertible {
  id?: number;
  name: string;
  slug?: string;
}

/**
 * The MHCT-derived tables baked in by scripts/update-data.js. These used to be
 * fetched from the client on every page view; they're prerendered now, so the
 * shapes mirror what api.mouse.rip returned.
 */

/** One reward row from opening a convertible. `chance` is a percent, e.g. "5.56". */
export interface ConvertibleRow {
  id: number;
  name: string;
  min: number;
  max: number;
  chance: string;
  /** Filled in at build time when the reward has an item page of its own. */
  slug?: string;
}

/** A mouse that drops a given item, with its locations pooled. */
export interface ItemDropper {
  mouse_name: string;
  mouse_slug: string;
  /** Every location it's been seen dropping the item, most catches first. */
  locations: string[];
  catches: number;
  /** Percent of catches that dropped at least one, across its locations. */
  drop_likelihood: number;
  /** Average quantity a catch, across its locations. */
  drops_per_catch: number;
  min: number;
  max: number;
}

/** An item a given mouse drops, with its locations pooled. */
export interface MouseDrop {
  id: number;
  name: string;
  /** The item's page, or null when the site doesn't list the item. */
  slug: string | null;
  /** Every location it's been seen dropping the item, most catches first. */
  locations: string[];
  catches: number;
  /** Percent of catches that dropped at least one, across its locations. */
  drop_likelihood: number;
  /** Average quantity a catch, across its locations. */
  drops_per_catch: number;
  min: number;
  max: number;
}

/** An item that drops at a location, with the mouse most likely to drop it there. */
export interface LocationLootRow {
  id: number;
  slug: string;
  name: string;
  /** That mouse's drop_likelihood: percent of its catches that dropped one. */
  rate: number;
  /** That mouse's average quantity a catch there. */
  drops_per_catch: number;
  mouse_name: string;
  mouse_slug: string;
  catches: number;
  min: number;
  max: number;
}

/** One item's loot with a setup: the average quantity a catch, and the share of catches (0 to 1) that drop any. */
export interface SetupLootItem {
  per_catch: number;
  chance: number;
}

/**
 * Every mouse's loot at a location with one stage, cheese and charm, from MHCT. `stage` is named as in the catch
 * rate data and `mhct_stage` is MHCT's own tags (finer in places). A null `charm` is every charm together; `-` is no
 * charm. Only the items a calculator uses are kept, by item type.
 */
export interface SetupLoot {
  stage: string;
  mhct_stage: string;
  cheese: string;
  charm: string | null;
  catches: number;
  loot: Record<string, SetupLootItem>;
}

/** Where a mouse is attracted, and how often. `rate` is in hundredths of a percent. */
export interface AttractionRow {
  /** The displayed no-charm rate comes from hunts with a charm that doesn't affect attraction. */
  inferredFromCharm?: boolean;
  location: string;
  stage: string | null;
  cheese: string;
  charm: string | null;
  rate: number;
  /** Null for MH-Tools rates, which don't publish a sample size. */
  total_hunts: number | null;
}

/** A treasure map a mouse can appear on. */
export interface MouseMapRow {
  map: string;
  rate: number;
  seen_maps: number;
  total_maps: number;
}
