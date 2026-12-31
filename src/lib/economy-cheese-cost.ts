/**
 * What a piece of cheese (or any other bait) really costs in gold: every way to get it (a shop, a crafting recipe,
 * a potion, or the Marketplace), priced through the whole chain, with the cheapest way picked for each ingredient.
 *
 * Built in two steps so the browser can redo the second when Markethunt's prices arrive:
 * buildEconomyData() reads the shop, recipe and potion files once (on the server), keeping only the items a bait
 * can be made from, and cheapestCosts() prices them with whatever prices it's given. Without prices only shop gold
 * counts, which is what the page shows before Markethunt answers or when it can't be reached.
 */

import { packIndex } from './item-records';

export interface EconomyPart {
  type: string;
  quantity: number;
}

interface RouteBase {
  /** What one use of the route costs in gold, before its parts. */
  gold: number;
  parts: EconomyPart[];
  /** Pieces of the item one use gives. */
  yield: number;
}

export type EconomyRoute =
  | (RouteBase & {
      kind: 'shop';
      shop: string;
      shopName: string;
      /** A pack's name, when the shop sells a pack. */ pack?: string;
    })
  | (RouteBase & { kind: 'recipe'; recipe: string; name: string })
  | (RouteBase & { kind: 'potion'; potion: string; title: string });

export interface EconomyItem {
  type: string;
  id: number;
  name: string;
  classification: string;
  tradable: boolean;
}

export interface EconomyData {
  items: Record<string, EconomyItem>;
  routes: Record<string, EconomyRoute[]>;
  /** Hunter titles in rank order, for potions that brew more at higher titles. */
  titles: { id: string; name: string }[];
}

interface ShopFile {
  id: string;
  name: string;
  items: {
    type: string;
    name: string;
    category: string;
    gold_cost: number;
    item_costs: (EconomyPart & { name: string })[];
  }[];
}
interface RecipeFile {
  type: string;
  name: string;
  status?: string;
  result: { type: string };
  quantity: number;
  ingredients: EconomyPart[];
}
interface PotionFile {
  type: string;
  recipes: {
    input: EconomyPart;
    output: EconomyPart;
    gold_cost: number;
    title_required: string;
  }[];
}
interface ItemFile {
  id: number;
  name: string;
  type: string;
  classification: string;
  tradable?: boolean;
}

export const SUPER_BRIE = 'super_brie_cheese';

/**
 * Every bait's routes, and the routes of everything they're made from. `open` says whether a shop can be used now:
 * Ronza and the event shops come and go, and a closed one shouldn't win on price.
 */
export function buildEconomyData({
  shops,
  recipes,
  potions,
  items,
  titles,
  open = () => true,
  roots,
}: {
  shops: ShopFile[];
  recipes: RecipeFile[];
  potions: PotionFile[];
  items: ItemFile[];
  titles: { id: string; name: string; order: number }[];
  open?: (shopName: string) => boolean;
  /** The items to price, with everything they're made from. Every bait by default. */
  roots?: string[];
}): EconomyData {
  const byType = new Map(items.map((item) => [item.type, item]));
  const byId = new Map(items.map((item) => [item.id, item]));
  const packs = packIndex(items, {}).fixed;
  const all = new Map<string, EconomyRoute[]>();
  const add = (type: string, route: EconomyRoute) => {
    if (!byType.has(type) || route.yield <= 0 || route.parts.some((part) => !byType.has(part.type))) return;
    const list = all.get(type);
    if (list) list.push(route);
    else all.set(type, [route]);
  };
  const parts = (list: EconomyPart[]) => list.map(({ type, quantity }) => ({ type, quantity }));

  for (const shop of shops) {
    if (!open(shop.name)) continue;
    for (const entry of shop.items) {
      const gold = entry.gold_cost;
      const route = { kind: 'shop' as const, shop: shop.id, shopName: shop.name, gold, parts: parts(entry.item_costs) };
      const pack = byType.get(entry.type);
      const contents = pack?.classification === 'convertible' ? packs.get(pack.id) : undefined;
      if (contents) {
        // A pack counts for its contents only when it holds one kind of item; a mixed pack has no price for each.
        const [only] = contents;
        const item = contents.length === 1 && only.quantity ? byId.get(only.id) : undefined;
        if (item) add(item.type, { ...route, yield: only.quantity!, pack: entry.name });
      } else {
        add(entry.type, { ...route, yield: 1 });
      }
    }
  }
  for (const recipe of recipes) {
    if (recipe.status && recipe.status !== 'active') continue;
    add(recipe.result.type, {
      kind: 'recipe',
      recipe: recipe.type,
      name: recipe.name,
      gold: 0,
      parts: parts(recipe.ingredients),
      yield: recipe.quantity,
    });
  }
  for (const potion of potions) {
    for (const brew of potion.recipes) {
      add(brew.output.type, {
        kind: 'potion',
        potion: potion.type,
        title: brew.title_required,
        gold: brew.gold_cost,
        // Each brew uses up one potion as well as the cheese that goes in.
        parts: [{ type: potion.type, quantity: 1 }, ...parts([brew.input])],
        yield: brew.output.quantity,
      });
    }
  }

  // Keep the roots and what they're made from, however many steps down.
  const keep = new Set<string>();
  const queue = roots ? [...roots] : items.filter((item) => item.classification === 'bait').map((item) => item.type);
  while (queue.length) {
    const type = queue.pop()!;
    if (keep.has(type)) continue;
    keep.add(type);
    for (const route of all.get(type) ?? []) for (const part of route.parts) queue.push(part.type);
  }

  const kept: EconomyData['items'] = {};
  const routes: EconomyData['routes'] = {};
  for (const type of keep) {
    const item = byType.get(type);
    if (!item) continue;
    kept[type] = {
      type,
      id: item.id,
      name: item.name,
      classification: item.classification,
      tradable: Boolean(item.tradable),
    };
    const list = all.get(type);
    if (list) routes[type] = list;
  }
  return {
    items: kept,
    routes,
    titles: titles.toSorted((a, b) => a.order - b.order).map(({ id, name }) => ({ id, name })),
  };
}

/** Markethunt's latest price for each tradable item, in gold, by item id. */
export type MarketPrices = ReadonlyMap<number, number>;

export interface CostOptions {
  prices?: MarketPrices | null;
  /** Keep barter-only ingredients in a gold estimate instead of assuming a currency exchange. */
  goldShopsOnly?: boolean;
  /** The hunter's title: potions brew more at higher titles, and a lower title can't use those brews. */
  title?: string;
  /** Items the hunter farms or already has, which count as no gold. */
  free?: ReadonlySet<string>;
  /** “Use as is” still permits a direct purchase, but never adds a recipe back to the shopping list. */
  asIs?: ReadonlySet<string>;
}

export type CostSource =
  | { kind: 'market' }
  | { kind: 'free' }
  | { kind: 'route'; route: EconomyRoute }
  /** No gold price: it only comes from hunting, chests, or events. */
  | { kind: 'farmed' };

export interface Cost {
  /** Gold for one piece, counting farmed ingredients as nothing. */
  gold: number;
  source: CostSource;
  /** Farmed items somewhere in the chain, counted once for each part that needs one. */
  farmed: number;
}

const EPSILON = 1e-9;

/** Whether the hunter's title is high enough for a potion brew. Unknown titles allow every brew. */
function titleAllows(data: EconomyData, title: string | undefined, required: string) {
  if (!title) return true;
  const order = data.titles.findIndex((entry) => entry.id === title);
  const needed = data.titles.findIndex((entry) => entry.id === required);
  return order < 0 || needed < 0 || needed <= order;
}

export function usableRoutes(data: EconomyData, type: string, title?: string): EconomyRoute[] {
  return (data.routes[type] ?? []).filter((route) => route.kind !== 'potion' || titleAllows(data, title, route.title));
}

/** Each way to get an item once: a potion's brews of one cheese come down to the biggest the title allows. */
export function bestRoutes(data: EconomyData, type: string, title?: string): EconomyRoute[] {
  const best = new Map<string, EconomyRoute>();
  const others: EconomyRoute[] = [];
  for (const route of usableRoutes(data, type, title)) {
    if (route.kind !== 'potion') {
      others.push(route);
      continue;
    }
    const key = route.potion + '|' + route.parts.map((part) => part.type).join(',');
    const current = best.get(key);
    if (!current || route.yield > current.yield) best.set(key, route);
  }
  return [...others, ...best.values()];
}

/** A route's gold for one piece, from the costs of its parts. */
export function routeGold(route: EconomyRoute, costs: ReadonlyMap<string, Cost>): number {
  let gold = route.gold;
  for (const part of route.parts) gold += part.quantity * (costs.get(part.type)?.gold ?? 0);
  return gold / route.yield;
}

function routeFarmed(route: EconomyRoute, costs: ReadonlyMap<string, Cost>): number {
  let farmed = 0;
  for (const part of route.parts) {
    const cost = costs.get(part.type);
    farmed += !cost || cost.source.kind === 'farmed' ? 1 : cost.farmed;
  }
  return farmed;
}

/**
 * Farmed items have no gold price, so a route that needs fewer of them wins first, then the one with less gold. A
 * route through a potion the hunter has to hunt for isn't cheaper than buying the cheese, it just costs something
 * other than gold. Marking an item free takes it out of that count.
 */
const better = (a: { gold: number; farmed: number }, b: Cost | undefined) =>
  !b || a.farmed < b.farmed || (a.farmed === b.farmed && a.gold < b.gold - EPSILON);

/**
 * The cheapest way to get every item in the data, for one piece. Items the hunter marks free cost nothing; tradable
 * items can always be bought at the Marketplace price; everything else takes its cheapest route, priced from the
 * cheapest way to get each of its parts. Items with no route and no price are farmed, at no gold.
 */
export function cheapestCosts(data: EconomyData, options: CostOptions = {}): Map<string, Cost> {
  const { prices, title, free } = options;
  const costs = new Map<string, Cost>();
  for (const [type, item] of Object.entries(data.items)) {
    if (free?.has(type)) costs.set(type, { gold: 0, source: { kind: 'free' }, farmed: 0 });
    else {
      const price = item.tradable ? prices?.get(item.id) : undefined;
      if (price !== undefined) costs.set(type, { gold: price, source: { kind: 'market' }, farmed: 0 });
    }
  }
  const available = (type: string) => {
    const routes = usableRoutes(data, type, title);
    return routes.filter((route) =>
      route.kind === 'shop' ? !options.goldShopsOnly || route.gold > 0 : !options.asIs?.has(type),
    );
  };
  const candidates = Object.keys(data.routes)
    .filter((type) => !free?.has(type))
    .map((type) => [type, available(type)] as const);
  // With no price and no way to make or buy it, an item is farmed: no gold, but the hunter has to hunt for it.
  for (const type of Object.keys(data.items)) {
    const routes = available(type).filter((route) => !route.parts.some((part) => part.type === type));
    if (!costs.has(type) && routes.length === 0) {
      costs.set(type, { gold: 0, source: { kind: 'farmed' }, farmed: 1 });
    }
  }

  // Relax until nothing gets cheaper. A route counts once every part has a cost, and costs only ever go down, so
  // this settles in a few passes; the cap stops a loop of potions that pay for themselves from running forever.
  for (let pass = 0; pass < 40; pass++) {
    let changed = false;
    for (const [type, routes] of candidates) {
      for (const route of routes) {
        // A route that needs the item itself can't make it cheaper.
        if (route.parts.some((part) => part.type === type || !costs.has(part.type))) continue;
        const option = { gold: routeGold(route, costs), farmed: routeFarmed(route, costs) };
        if (better(option, costs.get(type))) {
          costs.set(type, { ...option, source: { kind: 'route', route } });
          changed = true;
        }
      }
    }
    if (!changed) break;
  }
  // Whatever is left only comes from a loop of its own recipes, with nothing to start it.
  for (const type of Object.keys(data.items)) {
    if (!costs.has(type)) costs.set(type, { gold: 0, source: { kind: 'farmed' }, farmed: 1 });
  }
  return costs;
}

/** One line of a cost breakdown: how many of an item one piece (or the asked-for amount) takes, and how it's got. */
export interface CostNode {
  type: string;
  quantity: number;
  /** Gold for all `quantity`, including what's below. */
  gold: number;
  source: CostSource;
  children: CostNode[];
}

/** The chosen chain for `quantity` pieces of an item, step by step down to what's bought or farmed. */
export function costTree(
  type: string,
  quantity: number,
  costs: ReadonlyMap<string, Cost>,
  parents: ReadonlySet<string> = new Set(),
  selectedRoute?: EconomyRoute,
): CostNode {
  const cost: Cost = selectedRoute
    ? { source: { kind: 'route', route: selectedRoute }, gold: 0, farmed: 0 }
    : (costs.get(type) ?? { gold: 0, source: { kind: 'farmed' }, farmed: 1 });
  const node: CostNode = { type, quantity, gold: cost.gold * quantity, source: cost.source, children: [] };
  if (cost.source.kind !== 'route' || parents.has(type)) return node;
  const { route } = cost.source;
  const uses = Math.ceil(quantity / route.yield);
  node.quantity = uses * route.yield;
  const path = new Set([...parents, type]);
  node.children = route.parts.map((part) => costTree(part.type, part.quantity * uses, costs, path));
  node.gold = uses * route.gold + node.children.reduce((sum, child) => sum + child.gold, 0);
  return node;
}

/** Everything bought, farmed, or marked free at the bottom of a tree, added up by item, plus the gold paid along the way. */
export function costTotals(tree: CostNode): {
  bought: { type: string; quantity: number; gold: number; source: 'market' | 'shop' }[];
  farmed: { type: string; quantity: number }[];
  free: { type: string; quantity: number }[];
  /** Gold paid to use potions. */
  potionGold: number;
  /** Gold paid to shops for things bought with other items as well as gold. */
  shopGold: number;
} {
  const bought = new Map<string, { type: string; quantity: number; gold: number; source: 'market' | 'shop' }>();
  const farmed = new Map<string, { type: string; quantity: number }>();
  const free = new Map<string, { type: string; quantity: number }>();
  let potionGold = 0;
  let shopGold = 0;
  const tally = (map: Map<string, { type: string; quantity: number }>, node: CostNode) => {
    const entry = map.get(node.type);
    if (entry) entry.quantity += node.quantity;
    else map.set(node.type, { type: node.type, quantity: node.quantity });
  };
  const walk = (node: CostNode) => {
    const { source } = node;
    if (source.kind === 'market') {
      const entry = bought.get(node.type) ?? { type: node.type, quantity: 0, gold: 0, source: 'market' as const };
      entry.quantity += node.quantity;
      entry.gold += node.gold;
      bought.set(node.type, entry);
    } else if (source.kind === 'farmed') tally(farmed, node);
    else if (source.kind === 'free') tally(free, node);
    else {
      const uses = node.quantity / source.route.yield;
      if (source.route.parts.length === 0) {
        // Bought outright from a shop.
        const entry = bought.get(node.type) ?? { type: node.type, quantity: 0, gold: 0, source: 'shop' as const };
        entry.quantity += node.quantity;
        entry.gold += source.route.gold * uses;
        bought.set(node.type, entry);
      } else if (source.route.kind === 'potion') potionGold += source.route.gold * uses;
      else shopGold += source.route.gold * uses;
      node.children.forEach(walk);
    }
  };
  walk(tree);
  return {
    bought: [...bought.values()],
    farmed: [...farmed.values()],
    free: [...free.values()],
    potionGold,
    shopGold,
  };
}

/** Gold as SUPER|brie+, from SUPER|brie+'s Marketplace price. Undefined without one. */
export function inSuperBrie(gold: number, data: EconomyData, prices?: MarketPrices | null): number | undefined {
  const sb = data.items[SUPER_BRIE];
  const price = sb && prices?.get(sb.id);
  return price ? gold / price : undefined;
}

/** The baits a hunter can price: those with a way to make or buy them, or a Marketplace listing. */
export function priceableBaits(data: EconomyData): EconomyItem[] {
  return Object.values(data.items)
    .filter((item) => item.classification === 'bait' && (item.tradable || data.routes[item.type]?.length))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** A short name for a route, as the breakdown and the alternatives list show it. */
export function routeLabel(route: EconomyRoute, data: EconomyData): string {
  if (route.kind === 'shop') return (route.pack ? route.pack + ' from ' : 'Buy in ') + route.shopName;
  if (route.kind === 'recipe') return 'Craft: ' + route.name;
  const potion = data.items[route.potion]?.name ?? route.potion;
  const input = route.parts.find((part) => part.type !== route.potion);
  const title = data.titles.find((entry) => entry.id === route.title)?.name;
  const using = input ? ` on ${input.quantity} ${data.items[input.type]?.name ?? input.type}` : '';
  return `Use 1 ${potion}${using}${title && route.title !== data.titles[0]?.id ? ` (${title} and up)` : ''}`;
}
