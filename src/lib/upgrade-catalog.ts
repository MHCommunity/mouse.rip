/**
 * The weapons and bases a hunter can buy or craft, with what each costs and where, for the upgrade planner.
 *
 * Built at build time from the game's shops, recipes, and item records, and from the order the trap progression
 * guide recommends. The planner page sends the result to the browser, which works out catch rates from it.
 */

import { headingSlug } from './heading-id';

/** An item spent on a purchase. */
export interface UpgradePart {
  type: string;
  name: string;
  quantity: number;
  /** What one costs in gold, when a shop open all year sells it for gold alone. */
  gold?: number;
}

/** One way to get an item: a shop's price (shared by every shop that asks the same), or a recipe. */
export interface UpgradeSource {
  kind: 'shop' | 'craft';
  /** The shops with this price, their location pages, and the rank order each needs. Empty for a recipe. */
  places: { name: string; href?: string; article?: string; rank: number }[];
  /** The recipe's name, for a craft. */
  recipe?: string;
  gold: number;
  /** Items spent other than weapons and bases. */
  parts: UpgradePart[];
  /**
   * Weapons and bases that must be owned first: spent in the upgrade, smashed for their parts, or only needed. Each
   * entry lists the items that would do, any one of them: two Obelisk traps both smash into Obelisk Parts.
   */
  needs: string[][];
  /** Anything else the shop asks for first, such as "Warpath Victory", by name. */
  requirements: string[];
  /** The lowest rank order this way needs: the item's own rank, or the shop location's when that is higher. */
  rank: number;
  /** Sold only while an event area is open, and that event wasn't running at the last data update. */
  closed: boolean;
}

export interface UpgradeOption {
  type: string;
  name: string;
  kind: 'weapon' | 'base';
  /** The rank order the game says the item needs. */
  rank: number;
  sources: UpgradeSource[];
}

export interface UpgradeRank {
  id: string;
  name: string;
  order: number;
  /** The locations this rank opens, by the catch rate data's location id, in travel order. */
  locations: { id: string; name: string }[];
}

/** One table of the trap progression guide: its rows in upgrade order. */
export interface UpgradePath {
  /** The guide's heading id, such as "physical" or "standard-bases". */
  id: string;
  title: string;
  rows: { types: string[]; optional: boolean }[];
}

export interface UpgradeCatalog {
  options: UpgradeOption[];
  ranks: UpgradeRank[];
  paths: UpgradePath[];
  /** A location's name in a sentence, such as "the Meadow", by location id, where it differs from the name. */
  articles: Record<string, string>;
}

interface ShopItem {
  type: string;
  name: string;
  category: string;
  gold_cost: number;
  item_costs: { type: string; name: string; quantity: number }[];
  requirements: { type: string; name: string; quantity: number }[];
}

export interface UpgradeCatalogInput {
  items: {
    type: string;
    name: string;
    classification: string;
    required_title?: string;
    parts?: Record<string, number>;
  }[];
  shops: { id: string; name: string; items: ShopItem[] }[];
  recipes: {
    type: string;
    name: string;
    result: { type: string };
    ingredients?: { type: string; name: string; quantity: number }[] | null;
  }[];
  titles: { id: string; name: string; order: number }[];
  /** Each location's rank id, by environment id. */
  locationRanks: Map<string, string>;
  /** The weapons and bases the catch rate data has stats for. Anything else can't be compared. */
  gear: Set<string>;
  ranks: UpgradeRank[];
  articles: Record<string, string>;
  /** The trap progression guide's Markdown. */
  guide: string;
  /** A shop's location page, and its name in a sentence ("the Meadow"), by the shop's location name. */
  shopPlace: (name: string) => { href?: string; article?: string };
  /** Whether a shop is only open during an event that isn't running. */
  shopClosed: (name: string) => boolean;
}

const LINK = /\]\(\/items\/([a-z0-9-]+)\)/g;

/**
 * The guide's tables in order, each item linked by its page. A row marked *Optional*, or one that replaces another
 * ("instead of Chrome MonstroBot"), is a step a hunter can skip.
 */
export function progressionPaths(guide: string, typeBySlug: Map<string, string>): UpgradePath[] {
  const paths: UpgradePath[] = [];
  let current: UpgradePath | undefined;
  // A section can offer two routes ("Option 1: Lower cost", "Option 2: Higher catch rate"). The first is the one
  // to follow; a later option's steps are alternatives, and the steps both share are listed once.
  let alternative = false;
  for (const line of guide.split('\n')) {
    const heading = /^###\s+(.+)$/.exec(line);
    if (heading) {
      const title = heading[1].trim();
      current = { id: headingSlug(title) ?? title, title, rows: [] };
      paths.push(current);
      alternative = false;
      continue;
    }
    if (/^##\s/.test(line)) current = undefined;
    const option = /^####\s+Option\s+(\d+)/i.exec(line);
    if (option) alternative = Number(option[1]) > 1;
    else if (/^####\s/.test(line)) alternative = false;
    if (!current || !line.startsWith('|')) continue;
    const listed = new Set(current.rows.flatMap((row) => row.types));
    const types = [...line.matchAll(LINK)].flatMap((match) => typeBySlug.get(match[1]) ?? []);
    if (!types.length || types.every((type) => listed.has(type))) continue;
    current.rows.push({
      types: types.filter((type) => !listed.has(type)),
      optional: alternative || /\*Optional\*|\binstead of\b/i.test(line),
    });
  }
  return paths.filter((path) => path.rows.length);
}

/** The same price at another shop: the same gold, items, and requirements. */
const priceKey = (source: Omit<UpgradeSource, 'places'>) =>
  JSON.stringify([source.gold, source.parts, source.needs, source.requirements, source.closed]);

export function buildUpgradeCatalog(input: UpgradeCatalogInput): UpgradeCatalog {
  const rankOrder = new Map(input.titles.map((title) => [title.id, title.order]));
  const items = new Map(input.items.map((item) => [item.type, item]));
  const isGear = (type: string) => {
    const classification = items.get(type)?.classification;
    return classification === 'weapon' || classification === 'base';
  };
  // Smashing a weapon or base gives its parts, which some upgrade recipes ask for.
  const partsOf = new Map<string, string[]>();
  for (const item of input.items) {
    if (item.classification !== 'weapon' && item.classification !== 'base') continue;
    for (const part of Object.keys(item.parts ?? {})) partsOf.set(part, [...(partsOf.get(part) ?? []), item.type]);
  }
  /** What a cost asks the hunter to own, if it's a weapon or base or the parts of one. */
  const gearFor = (type: string): string[] | undefined => (isGear(type) ? [type] : partsOf.get(type));
  const needsOf = (costs: { type: string }[]) => {
    const seen = new Set<string>();
    return costs.flatMap(({ type }) => {
      const gear = gearFor(type);
      const key = gear?.join();
      if (!gear || seen.has(key!)) return [];
      seen.add(key!);
      return [gear];
    });
  };
  // Ingredients a shop open all year sells for gold alone, at the lowest price.
  const goldPrice = new Map<string, number>();
  for (const shop of input.shops) {
    if (input.shopClosed(shop.name)) continue;
    for (const item of shop.items) {
      if (item.gold_cost <= 0 || item.item_costs.length || item.requirements.length) continue;
      goldPrice.set(item.type, Math.min(goldPrice.get(item.type) ?? Infinity, item.gold_cost));
    }
  }
  const part = ({ type, name, quantity }: { type: string; name: string; quantity: number }): UpgradePart => {
    const gold = goldPrice.get(type);
    return gold === undefined ? { type, name, quantity } : { type, name, quantity, gold };
  };

  const sources = new Map<string, Map<string, UpgradeSource>>();
  const add = (type: string, source: UpgradeSource) => {
    const list = sources.get(type) ?? new Map<string, UpgradeSource>();
    sources.set(type, list);
    const key = source.kind + priceKey(source) + (source.recipe ?? '');
    const same = list.get(key);
    if (!same) return list.set(key, source);
    same.places.push(...source.places);
    same.places.sort((a, b) => a.rank - b.rank);
    same.rank = Math.min(same.rank, source.rank);
  };
  const itemRank = (type: string) => rankOrder.get(items.get(type)?.required_title ?? '') ?? 1;

  for (const shop of input.shops) {
    const shopRank = rankOrder.get(input.locationRanks.get(shop.id) ?? '') ?? 1;
    for (const listing of shop.items) {
      if (!input.gear.has(listing.type)) continue;
      const rank = Math.max(itemRank(listing.type), shopRank);
      add(listing.type, {
        kind: 'shop',
        places: [{ name: shop.name, ...input.shopPlace(shop.name), rank }],
        gold: listing.gold_cost,
        parts: listing.item_costs.filter((cost) => !gearFor(cost.type)).map(part),
        needs: needsOf([...listing.item_costs, ...listing.requirements]),
        requirements: listing.requirements.filter((cost) => !gearFor(cost.type)).map((cost) => cost.name),
        rank,
        closed: input.shopClosed(shop.name),
      });
    }
  }

  for (const recipe of input.recipes) {
    const type = recipe.result.type;
    const ingredients = recipe.ingredients ?? [];
    if (!input.gear.has(type) || !ingredients.length) continue;
    // Rebuilding a smashed trap from its own parts isn't a way to get one.
    if (ingredients.some((ingredient) => partsOf.get(ingredient.type)?.includes(type))) continue;
    add(type, {
      kind: 'craft',
      places: [],
      recipe: recipe.name,
      gold: 0,
      parts: ingredients.filter((ingredient) => !gearFor(ingredient.type)).map(part),
      needs: needsOf(ingredients),
      requirements: [],
      rank: itemRank(type),
      closed: false,
    });
  }

  const options: UpgradeOption[] = [];
  for (const [type, found] of sources) {
    const item = items.get(type);
    if (!item) continue;
    const list = [...found.values()];
    // A recipe that makes the same thing a shop sells is usually how the shop's own kit is used. Keep the shop.
    const shopSells = list.some((source) => source.kind === 'shop');
    options.push({
      type,
      name: item.name,
      kind: item.classification === 'weapon' ? 'weapon' : 'base',
      rank: itemRank(type),
      sources: shopSells ? list.filter((source) => source.kind === 'shop') : list,
    });
  }
  options.sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name));

  const typeBySlug = new Map(input.items.map((item) => [item.type.replaceAll('_', '-'), item.type]));
  return {
    options,
    ranks: input.ranks,
    paths: progressionPaths(input.guide, typeBySlug),
    articles: input.articles,
  };
}
