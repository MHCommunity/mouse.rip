/**
 * The cheese crafting guide's content: for each cheese, where to hunt with it, where to buy it, how to craft it,
 * and which potions make it or turn it into something else. scripts/cheese-crafting-guide.ts writes it to
 * src/content/guides/cheese-crafting.md, so the guide changes when the game data does.
 */

import regions from '@/data/locations.json';
import environments from '@/data/generated/environments.json';
import gameItems from '@/data/generated/game-items.json';
import rawRecipes from '@/data/generated/recipes.json';
import rawPotions from '@/data/generated/potions.json';
import rawShops from '@/data/generated/shops.json';
import itemDrops from '@/data/generated/item-drops.json';
import foundIn from '@/data/generated/item-found-in.json';
import titles from '@/data/generated/titles.json';
import catchRate from '@/data/generated/catch-rate.json';
import { LOCATION_ALIASES, isEventLocation } from './event-locations';
import { typeSlug } from './game-data-files';
import { unlockSentence, type RecipeUnlockSource, type UnlockPart } from './recipe-unlocks';

export interface Named {
  type: string;
  name: string;
}
export interface Counted extends Named {
  quantity: number;
}
interface ShopRow {
  type: string;
  gold_cost: number;
  item_costs: Counted[];
  requirements: Counted[];
}
export interface Shop {
  id: string;
  name: string;
  items: ShopRow[];
}
export interface RawRecipe extends RecipeUnlockSource {
  result: Named;
  quantity: number;
  ingredients: Counted[];
}
export interface RawPotion {
  id: number;
  type: string;
  name: string;
  recipes: { input: Counted; output: Counted; gold_cost: number; title_required: string }[];
}
interface Drop {
  mouse_name: string;
  mouse_slug: string;
  catches: number;
  drop_likelihood: number;
}
interface Item {
  id: number;
  type: string;
  name: string;
  classification: string;
  tags: string[];
}

export interface Place {
  name: string;
  href?: string;
}
export interface Listing {
  shop: Place;
  gold: number;
  items: Counted[];
  requirements: Counted[];
  event: boolean;
}
export interface Craft {
  /** The recipe's type, for the crafting planner. */
  type: string;
  quantity: number;
  ingredients: Counted[];
  unlock: UnlockPart[] | null;
}
/** One potion and one input: the fewest pieces at the lowest title, and the most at the highest. */
export interface Conversion {
  potion: Named;
  input: Counted;
  output: Counted;
  gold: number;
  most?: { quantity: number; title: string };
}
export interface Cheese extends Named {
  hunts: Place[];
  /** Where the game says the cheese belongs, for a cheese with no attraction data. */
  home?: Place;
  /** Hunted in so many places that the list would be noise. */
  everywhere: boolean;
  shops: Listing[];
  crafts: Craft[];
  madeBy: Conversion[];
  convertsTo: Conversion[];
}
export interface Section {
  id: string;
  name: string;
  cheeses: Cheese[];
}

const EVENT_TAGS = new Set(['great_winter_hunt', 'halloween', 'mousehunt_birthday', 'spring_hunt', 'lunar_new_year']);
/** A cheese hunted in more areas than this works almost anywhere, so the guide doesn't list them. */
const MANY_AREAS = 6;

const items = gameItems as Item[];
const itemByType = new Map(items.map((item) => [item.type, item]));
const regionOrder = regions.map((region) => region.id);
const locationRegion = new Map(
  regions.flatMap((region) => region.locations.map((location) => [location.name, region.id] as const)),
);
const locationOrder = new Map(regions.flatMap((region) => region.locations).map((location, i) => [location.name, i]));
const locationId = new Map(regions.flatMap((region) => region.locations).map((l) => [l.name, l.id]));
const environmentRegion = new Map(environments.map((environment) => [environment.id, environment.region]));
const titleOrder = new Map(titles.map((title) => [title.id, title.order]));
const titleName = new Map(titles.map((title) => [title.id, title.name.split('/')[0]]));

export function place(name: string): Place {
  const id = locationId.get(LOCATION_ALIASES[name] ?? name);
  return id ? { name, href: '/locations/' + id } : { name };
}

/** The game's own region ids use underscores and older names. */
function regionFromGame(id: string | undefined): string | undefined {
  if (!id) return;
  const mapped = { desert: 'sandtail-desert', zokor_zone: 'hollow-heights' }[id] ?? id.replaceAll('_', '-');
  return regionOrder.includes(mapped) ? mapped : undefined;
}

/** Locations with attraction data for each cheese, in map order. */
function huntsByCheese(): Map<string, string[]> {
  const byCheese = new Map<string, Set<string>>();
  for (const row of catchRate.populations) {
    const cheese = catchRate.cheeses[row[2]]?.type;
    const location = catchRate.locations[row[0]]?.name;
    if (!cheese || !location) continue;
    if (!byCheese.has(cheese)) byCheese.set(cheese, new Set());
    byCheese.get(cheese)!.add(location);
  }
  const order = (name: string) => locationOrder.get(LOCATION_ALIASES[name] ?? name) ?? Infinity;
  return new Map(
    [...byCheese].map(([cheese, names]) => [
      cheese,
      [...names].sort((a, b) => order(a) - order(b) || a.localeCompare(b)),
    ]),
  );
}

export function conversions(potions: RawPotion[]): Conversion[] {
  const out: Conversion[] = [];
  for (const potion of potions) {
    const byInput = new Map<string, RawPotion['recipes']>();
    for (const recipe of potion.recipes) {
      const key = recipe.input.type + '>' + recipe.output.type;
      byInput.set(key, [...(byInput.get(key) ?? []), recipe]);
    }
    for (const rows of byInput.values()) {
      const sorted = [...rows].sort(
        (a, b) => (titleOrder.get(a.title_required) ?? 0) - (titleOrder.get(b.title_required) ?? 0),
      );
      const [first] = sorted;
      const last = sorted.reduce((best, row) => (row.output.quantity > best.output.quantity ? row : best), first);
      out.push({
        potion: { type: potion.type, name: potion.name },
        input: first.input,
        output: first.output,
        gold: first.gold_cost,
        ...(last.output.quantity > first.output.quantity
          ? {
              most: {
                quantity: last.output.quantity,
                title: titleName.get(last.title_required) ?? last.title_required,
              },
            }
          : {}),
      });
    }
  }
  return out;
}

export function shopListings(shops: Shop[], type: string): Listing[] {
  return shops.flatMap((shop) =>
    shop.items
      .filter((row) => row.type === type)
      .map((row) => ({
        shop: place(shop.name),
        gold: row.gold_cost,
        items: row.item_costs,
        requirements: row.requirements,
        event: isEventLocation(shop.name),
      })),
  );
}

const environmentName = new Map(environments.map((environment) => [environment.id, environment.name]));
/** Item tags that name an area by something other than its environment id. */
const TAG_AREAS: Record<string, string> = { crystal_library: 'zugzwang_library', zz_tower: 'zugzwang_tower' };
function homeFor(item: Item): { home?: Place } {
  const name = item.tags.map((tag) => environmentName.get(TAG_AREAS[tag] ?? tag)).find(Boolean);
  return name && !isEventLocation(name) ? { home: place(name) } : {};
}

function sectionFor(cheese: Item, hunts: string[]): string {
  if (cheese.tags.some((tag) => EVENT_TAGS.has(tag))) return 'events';
  if (cheese.tags.includes('bait_standard') || hunts.length > MANY_AREAS) return 'standard';
  for (const name of hunts) {
    const region = locationRegion.get(LOCATION_ALIASES[name] ?? name);
    if (region) return region;
  }
  for (const tag of cheese.tags) {
    const region = regionFromGame(environmentRegion.get(TAG_AREAS[tag] ?? tag)) ?? regionFromGame(tag);
    if (region) return region;
  }
  return 'events';
}

export function cheeseSections(
  data: { recipes: RawRecipe[]; potions: RawPotion[]; shops: Shop[] } = {
    recipes: rawRecipes as RawRecipe[],
    potions: rawPotions as RawPotion[],
    shops: rawShops as Shop[],
  },
): Section[] {
  const hunts = huntsByCheese();
  const sectionOf = new Map<string, string>();
  const all = conversions(data.potions);
  const cheeses = items
    .filter((item) => item.classification === 'bait')
    .map((item): Cheese => {
      const where = hunts.get(item.type) ?? [];
      const everywhere = where.length > MANY_AREAS;
      const event = item.tags.some((tag) => EVENT_TAGS.has(tag));
      sectionOf.set(item.type, sectionFor(item, where));
      return {
        type: item.type,
        name: item.name,
        everywhere,
        // Event areas close, so only list them for event cheese.
        hunts: everywhere ? [] : where.filter((name) => event || !isEventLocation(name)).map(place),
        ...homeFor(item),
        shops: shopListings(data.shops, item.type),
        crafts: data.recipes
          .filter((recipe) => recipe.result.type === item.type)
          .sort((a, b) => a.quantity - b.quantity)
          .map((recipe) => ({
            type: recipe.type,
            quantity: recipe.quantity,
            ingredients: recipe.ingredients,
            unlock: unlockSentence(recipe),
          })),
        madeBy: all.filter((row) => row.output.type === item.type),
        convertsTo: all.filter((row) => row.input.type === item.type && row.output.type !== item.type),
      };
    })
    .filter((cheese) => cheese.shops.length || cheese.crafts.length || cheese.madeBy.length);

  const names = new Map<string, string>([
    ['standard', 'Standard cheese'],
    ...regions.map((region) => [region.id, region.name] as [string, string]),
    ['events', 'Event cheese'],
  ]);
  const firstHunt = (cheese: Cheese) =>
    Math.min(
      Infinity,
      ...cheese.hunts.map((hunt) => locationOrder.get(LOCATION_ALIASES[hunt.name] ?? hunt.name) ?? Infinity),
    );
  const standardOrder = [
    'cheddar_cheese',
    'marble_cheese',
    'swiss_cheese',
    'brie_cheese',
    'gouda_cheese',
    'super_brie_cheese',
  ];
  const rank = (type: string) => (standardOrder.includes(type) ? standardOrder.indexOf(type) : standardOrder.length);
  return [...names]
    .map(([id, name]) => ({
      id,
      name,
      cheeses: cheeses
        .filter((cheese) => sectionOf.get(cheese.type) === id)
        .sort((a, b) => rank(a.type) - rank(b.type) || firstHunt(a) - firstHunt(b) || a.name.localeCompare(b.name))
        // Standard cheese goes into dozens of potions, and each area cheese's entry already lists its own.
        .map((cheese) => (id === 'standard' ? { ...cheese, convertsTo: [] } : cheese)),
    }))
    .filter((section) => section.cheeses.length > 0);
}

/** Where an ingredient or potion comes from, as Markdown phrases: shops first, then drops, crafting, and chests. */
export function sourcePhrases(
  type: string,
  data: { recipes: RawRecipe[]; shops: Shop[] } = { recipes: rawRecipes as RawRecipe[], shops: rawShops as Shop[] },
): string[] {
  const item = itemByType.get(type);
  const phrases: string[] = [];
  const listings = shopListings(data.shops, type);
  const open = listings.filter((listing) => !listing.event);
  const preferred = open.length ? open : listings;
  if (preferred.length) {
    const shown = preferred.slice(0, 3).map((listing) => link(listing.shop) + ' (' + price(listing) + ')');
    if (preferred.length > 3) shown.push('other shops');
    phrases.push('sold at ' + list(shown) + (open.length ? '' : ' during the event'));
  }
  const drops = ((item && (itemDrops as Record<string, Drop[]>)[item.id]) ?? [])
    .filter((drop) => drop.catches >= 50 && drop.drop_likelihood > 0)
    .sort((a, b) => b.drop_likelihood - a.drop_likelihood)
    .slice(0, 3);
  if (drops.length) {
    phrases.push(
      'dropped by ' +
        list(drops.map((drop) => `[${drop.mouse_name}](/mice/${drop.mouse_slug}) (${percent(drop.drop_likelihood)})`)),
    );
  }
  const made = data.recipes.filter((recipe) => recipe.result.type === type);
  if (made.length) {
    const [recipe] = made;
    phrases.push('crafted from ' + list(recipe.ingredients.map(count)));
  }
  const chests = (item && (foundIn as Record<string, { name: string }[]>)[item.id]) ?? [];
  if (!phrases.length && chests.length) {
    phrases.push(
      'found in ' + list(chests.slice(0, 3).map((chest) => chest.name)) + (chests.length > 3 ? ', and others' : ''),
    );
  }
  return phrases;
}

const listFormat = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' });
const orFormat = new Intl.ListFormat('en', { style: 'long', type: 'disjunction' });
const list = (parts: string[]) => listFormat.format(parts);
const number = (value: number) => value.toLocaleString('en-US');
const pieces = (value: number) => number(value) + (value === 1 ? ' piece' : ' pieces');
const percent = (value: number) => (value >= 10 ? Math.round(value) : Math.round(value * 10) / 10) + '%';
export const itemLink = (item: Named) => `[${item.name}](/items/${typeSlug(item.type)})`;
const link = (where: Place) => (where.href ? `[${where.name}](${where.href})` : where.name);
const count = (part: Counted) =>
  part.type === 'gold_stat_item' ? number(part.quantity) + ' gold' : number(part.quantity) + ' ' + itemLink(part);
const price = (listing: Listing) =>
  list([listing.gold ? number(listing.gold) + ' gold' : '', ...listing.items.map(count)].filter(Boolean)) || 'free';
const goldText = (gold: number) => (gold ? number(gold) + ' gold per potion' : 'no gold');

function unlockMarkdown(parts: UnlockPart[]): string {
  return parts.map((part) => (typeof part === 'string' ? part : `[${part.text}](${part.href})`)).join('');
}

function conversionText(row: Conversion, made: boolean): string {
  const into = made ? pieces(row.output.quantity) : number(row.output.quantity) + ' ' + itemLink(row.output);
  const most = row.most ? `, or ${number(row.most.quantity)} at ${row.most.title}` : '';
  return `${number(row.input.quantity)} ${itemLink(row.input)} into ${into} (${goldText(row.gold)}${most})`;
}

function cheeseMarkdown(cheese: Cheese): string {
  const lines: string[] = ['### ' + cheese.name, ''];
  const facts: string[] = [];
  if (cheese.everywhere) facts.push(`${itemLink(cheese)} attracts mice in most areas.`);
  else if (cheese.hunts.length) facts.push(`Hunt with ${itemLink(cheese)} at ${list(cheese.hunts.map(link))}.`);
  else if (cheese.home) facts.push(`Hunt with ${itemLink(cheese)} at ${link(cheese.home)}.`);
  else facts.push(`${itemLink(cheese)} is an event cheese.`);

  const open = cheese.shops.filter((shop) => !shop.event);
  const shops = open.length ? open : cheese.shops;
  if (shops.length) {
    // A requirement is an item you keep, or an adventure (type ending in _adv) you've finished.
    const needs = (listing: Listing) => {
      const adventures = listing.requirements.filter((part) => part.type.endsWith('_adv'));
      const owned = listing.requirements.filter((part) => !part.type.endsWith('_adv'));
      return (
        (owned.length ? `, once you have ${list(owned.map(itemLink))}` : '') +
        (adventures.length ? `, after you finish ${list(adventures.map(itemLink))}` : '')
      );
    };
    // Most shops in a region charge the same, so name the price once for all of them.
    const byPrice = new Map<string, Listing[]>();
    for (const shop of shops) {
      const key = price(shop) + needs(shop);
      byPrice.set(key, [...(byPrice.get(key) ?? []), shop]);
    }
    const offers = [...byPrice].map(([cost, listings]) => {
      const names = listings.slice(0, 4).map((listing) => link(listing.shop));
      if (listings.length > 4) names.push('other shops');
      return `${orFormat.format(names)} for ${cost}`;
    });
    facts.push('Buy it at ' + offers.join(', or at ') + (open.length ? '' : ' while the event runs') + '.');
  }
  lines.push(facts.join(' '));

  const bullets: string[] = [];
  for (const craft of cheese.crafts) {
    const unlock = craft.unlock ? ' ' + unlockMarkdown(craft.unlock) : '';
    bullets.push(
      `Craft ${pieces(craft.quantity)} from ${list(craft.ingredients.map(count))}.${unlock} [Plan it](/reference/crafting?item=${cheese.type}).`,
    );
  }
  for (const row of cheese.madeBy) bullets.push(`${itemLink(row.potion)} turns ${conversionText(row, true)}.`);
  for (const row of cheese.convertsTo) bullets.push(`${itemLink(row.potion)} turns ${conversionText(row, false)}.`);
  if (bullets.length) lines.push('', ...bullets.map((bullet) => '- ' + bullet));
  return lines.join('\n');
}

/** Every ingredient and potion the cheese entries name, with where each comes from. */
export function ingredientRows(sections: Section[]): { item: Named; sources: string[] }[] {
  const cheeses = new Set(sections.flatMap((section) => section.cheeses.map((cheese) => cheese.type)));
  const seen = new Map<string, Named>();
  for (const cheese of sections.flatMap((section) => section.cheeses)) {
    for (const craft of cheese.crafts)
      for (const part of craft.ingredients) if (!cheeses.has(part.type)) seen.set(part.type, part);
    for (const row of [...cheese.madeBy, ...cheese.convertsTo]) seen.set(row.potion.type, row.potion);
  }
  return [...seen.values()]
    .filter((item) => item.type !== 'gold_stat_item')
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((item) => ({ item, sources: sourcePhrases(item.type) }));
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The whole guide, as written to src/content/guides/cheese-crafting.md. */
export function cheeseCraftingMarkdown(sections: Section[] = cheeseSections()): string {
  const intro = [
    'Most areas past the Meadow want their own cheese. Each entry below says where to hunt with a cheese, where to buy it, how to craft it, and which potions make it or turn it into another cheese. Potion amounts are for the lowest title that can use the potion, with the most you can get at a higher title in parentheses. The potions that turn standard cheese into an area’s cheese are listed under that area’s cheese.',
    'The [crafting planner](/reference/crafting) adds up every ingredient for a batch. [Where the ingredients come from](#where-the-ingredients-come-from) lists the shops and mice for each ingredient and potion. Drop rates come from [MHCT](https://www.mhct.win) records.',
  ];
  const body = sections.map(
    (section) => '## ' + section.name + '\n\n' + section.cheeses.map(cheeseMarkdown).join('\n\n'),
  );
  // A pipe in a name, as in SUPER|brie+, would end a table cell.
  const cell = (text: string) => text.replaceAll('|', '\\|');
  const rows = ingredientRows(sections).map(
    ({ item, sources }) =>
      `| ${cell(itemLink(item))} | ${cell(sources.length ? capitalize(sources.join('; ')) : 'Unknown')} |`,
  );
  const table = [
    '## Where the ingredients come from',
    '',
    'Up to three shops and the three mice most likely to drop each item.',
    '',
    '| Item | Where it comes from |',
    '| --- | --- |',
    ...rows,
  ].join('\n');
  return [...intro, ...body, table].join('\n\n') + '\n';
}
