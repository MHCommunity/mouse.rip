import 'server-only';

import type { AttractionRow, ConvertibleRow, GameItem, ItemDropper, Mouse } from '@/types';
import { adventure, titleAchievement } from './adventures';
import { itemDisplayName, classificationName } from '@/lib/item-classifications';
import { getItemSources } from '@/lib/item-sources';
import { POWER_TYPES, powerTypeLabel } from '@/lib/power-types';
import { cleanDescription, formatNumber } from '@/utils';
import { mouseImageUrl } from '@/lib/image-urls';
import { encounterRequirement } from './encounter';
import { attractionEvidence, bestAttractionRow, formatAttractionRate } from '@/lib/attraction';

/**
 * Titles and descriptions for the mouse and item pages.
 *
 * These are built from the data on the page, not from the game's flavour text,
 * because the flavour text answers nothing anyone searches for. People look up
 * "acolyte mouse minluck" and "what's in a champion's chest" — so the snippet
 * leads with the best cheese, the minluck, the drop rate, the contents. The
 * point is that the search result answers the question before the click.
 */

/** Google truncates around 160; leave room rather than getting cut mid-word. */
const MAX_DESCRIPTION = 158;

// Keep the full in-game name when adding a suffix would crowd it out. The layout adds " | mouse.rip" (12
// characters), so 48 here keeps the whole title within the 60 that search results show.
function pageTitle(name: string, detail: string, short?: string) {
  for (const suffix of [detail, short]) {
    if (suffix && (name + ': ' + suffix).length <= 48) return name + ': ' + suffix;
  }
  return name;
}

/** "a" or "an" for a number as it's read aloud: an 8%, an 11.3%, an 18%, a 1.8%. */
function article(number: string): string {
  const whole = number.replace(/[^\d.]/g, '').split('.')[0];
  return whole.startsWith('8') || whole === '11' || whole === '18' ? 'an' : 'a';
}

function trim(text: string): string {
  if (text.length <= MAX_DESCRIPTION) return text;
  const cut = text.slice(0, MAX_DESCRIPTION);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > 0 ? lastSpace : cut.length).trimEnd()}…`;
}

/** Join the parts that exist into sentences, and cap the result. */
function sentences(...parts: (string | null | undefined)[]): string {
  return trim(parts.filter(Boolean).join(' '));
}

/** The power type a mouse is easiest to catch with: the lowest non-zero minluck. */
function bestMinluck(mouse: Mouse): { type: string; value: number } | null {
  const minlucks = mouse.minlucks as Record<string, number | undefined> | undefined;
  if (!minlucks) return null;

  let best: { type: string; value: number } | null = null;
  for (const type of POWER_TYPES) {
    const value = minlucks[type];
    if (!value || value <= 0) continue;
    if (!best || value < best.value) best = { type, value };
  }
  return best;
}

export function mouseSeo(mouse: Mouse, attraction: AttractionRow[]) {
  // The same pick as the page's "Best attraction rate" and search's quick answer.
  const best = bestAttractionRow(attraction);
  const minluck = bestMinluck(mouse);

  const requirement = encounterRequirement(mouse.type);
  const where = best
    ? `${requirement ? 'It' : mouse.name} accounts for ${formatAttractionRate(best.rate)} of attractions in ${best.location}${best.stage ? ` (${best.stage})` : ''} with ${best.cheese}${best.charm ? ` and ${best.charm}` : ''}.`
    : null;

  const luck = minluck ? `${powerTypeLabel(minluck.type)} minluck: ${formatNumber(minluck.value)}.` : null;

  const worth =
    mouse.points || mouse.gold
      ? `Worth ${formatNumber(mouse.points)} points and ${formatNumber(mouse.gold)} gold.`
      : null;

  // Fall back to the game's own text only when we have no data of our own.
  const fallback = cleanDescription(mouse.description ?? '');

  return {
    title: pageTitle(mouse.name, best ? 'minluck and attraction rates' : 'minluck and stats', 'minluck'),
    description:
      sentences(
        requirement && mouse.name + '. ' + requirement,
        where ?? (!requirement && (luck || worth) ? mouse.name + '.' : null),
        luck,
        worth,
      ) ||
      trim(fallback) ||
      `${mouse.name} in MouseHunt.`,
  };
}

interface ItemStats {
  power_type?: string;
  has_power?: boolean;
  power?: number;
  has_luck?: boolean;
  luck?: number;
  has_attraction_bonus?: boolean;
  attraction_bonus?: number;
  has_cheese_effect?: boolean;
  cheese_effect?: string;
}

/**
 * An item page's job depends on what the item is: a chest is looked up for its
 * contents, a trap for its stats, a loot item for where it drops. Lead with
 * whichever one this item actually has.
 */
export function itemSeo(item: GameItem, { contents, drops }: { contents: ConvertibleRow[]; drops: ItemDropper[] }) {
  const stats = (item.has_stats && typeof item.has_stats === 'object' ? item.has_stats : null) as ItemStats | null;
  const name = itemDisplayName(item);
  const entry = adventure(item);
  if (entry) {
    const areas = new Intl.ListFormat('en').format(entry.places.map((p) => p.name));
    const text = entry.archived
      ? `Past ${entry.rank.name} adventure${entry.year ? ' from ' + entry.year : ''}.`
      : `Requires the rank of ${entry.rank.name} or higher.`;
    return {
      title: pageTitle(name, 'adventure'),
      description: trim(`${name}. ${text} Hunting locations include ${areas}.`),
    };
  }
  const achievement = titleAchievement(item);
  if (achievement)
    return {
      title: pageTitle(name, 'wisdom required'),
      description: `Reach ${formatNumber(achievement.wisdom)} wisdom to earn the ${achievement.rank.name} title. Calculate how many hunts you need and see what this rank unlocks.`,
    };
  const fallback = cleanDescription(item.obtain_hint || item.description || '');
  const { shops, recipes, smashedFrom } = getItemSources(item.type);
  const source = recipes.length
    ? `Craft ${recipes[0].quantity} with ${new Intl.ListFormat('en').format(recipes[0].ingredients.map((part) => formatNumber(part.quantity) + ' × ' + part.name))}.`
    : shops.length
      ? `Listed at ${shops[0].shop} for ${shops[0].price}${shops[0].requirement}.`
      : null;

  if (!source && !contents.length && !drops.length && !stats && smashedFrom.length) {
    const parent = smashedFrom[0];
    return {
      title: pageTitle(name, 'how to get it'),
      description: sentences(
        `Use the Hunter’s Hammer on ${parent.name} to get ${formatNumber(parent.quantity)} × ${name}. Smashing consumes the original item.`,
      ),
    };
  }

  // A chest: what's in it, and how likely.
  if (contents.length > 0) {
    const top = contents
      .slice(0, 2)
      .map((row) => row.name)
      .join(' and ');
    const rest = contents.length - 2;
    const yields =
      rest > 0
        ? `${name} can contain ${top}, plus ${formatNumber(rest)} other ${rest === 1 ? 'reward' : 'rewards'}.`
        : `${name} can contain ${top}.`;

    return {
      title: pageTitle(name, "what's inside and drop odds", 'contents'),
      description: sentences(yields, source),
    };
  }

  // A trap, base, or charm: its numbers are the reason anyone looks it up.
  if (stats?.has_power && stats.power) {
    const parts = [
      `${formatNumber(stats.power)} ${stats.power_type ? powerTypeLabel(stats.power_type) + ' ' : ''}power`,
      stats.has_luck && stats.luck ? `${formatNumber(stats.luck)} luck` : null,
      stats.has_attraction_bonus && stats.attraction_bonus
        ? `${Math.round(stats.attraction_bonus * 100)}% attraction bonus`
        : null,
    ].filter(Boolean);

    return {
      title: pageTitle(name, stats.has_luck && stats.luck ? 'power, luck, and stats' : 'power and stats', 'stats'),
      description: sentences(
        `${name}: ${parts.join(', ')}.`,
        stats.has_cheese_effect && stats.cheese_effect ? `Cheese effect: ${stats.cheese_effect}.` : null,
        source,
      ),
    };
  }

  // Loot: where it drops and how often.
  const bestDrop = drops[0];
  if (bestDrop) {
    return {
      title: pageTitle(name, 'drop rates and locations', 'drop rates'),
      description: sentences(
        `${name} drops from ${bestDrop.mouse_name} in ${bestDrop.locations[0]}, at ${article(String(bestDrop.drop_likelihood))} ${bestDrop.drop_likelihood}% drop rate.`,
        drops.length > 1 ? `Dropped by ${formatNumber(drops.length)} mice.` : null,
      ),
    };
  }

  return {
    title: pageTitle(
      name,
      recipes.length
        ? 'crafting recipes'
        : shops.length
          ? 'shop prices'
          : 'MouseHunt ' + classificationName(item.classification).toLowerCase(),
      classificationName(item.classification).toLowerCase(),
    ),
    description: sentences(`${name} in MouseHunt.`, source ?? fallback),
  };
}

/**
 * Structured data for a mouse or item.
 *
 * Deliberately `Thing` rather than `Product`: these aren't for sale, and marking
 * up a game mouse with an offer and a price is the kind of thing that earns a
 * manual action. `additionalProperty` carries the stats in a form a machine can
 * actually read, which is the honest version of the same goal.
 */
function property(name: string, value: string | number) {
  return { '@type': 'PropertyValue', name, value };
}

const SITE = 'https://mouse.rip';

export function mouseJsonLd(mouse: Mouse, attraction: AttractionRow[], slug: string) {
  const { description } = mouseSeo(mouse, attraction);
  const minluck = bestMinluck(mouse);
  const best = bestAttractionRow(attraction);

  const requirement = encounterRequirement(mouse.type);
  const properties = [
    property('Points', mouse.points),
    requirement ? property('Encounter requirement', requirement) : null,
    best?.stage ? property('Stage', best.stage) : null,
    best ? property('Attraction sample', attractionEvidence(best)) : null,
    property('Gold', mouse.gold),
    mouse.group ? property('Group', mouse.group) : null,
    minluck ? property(`Minluck (${powerTypeLabel(minluck.type)})`, minluck.value) : null,
    best ? property('Cheese for attraction rate', best.cheese) : null,
    best?.charm ? property('Charm for attraction rate', best.charm) : null,
    best ? property('Location for attraction rate', best.location) : null,
    best ? property('Share of attractions', `${(best.rate / 100).toFixed(2)}%`) : null,
  ].filter(Boolean);

  return {
    '@context': 'https://schema.org',
    '@type': 'Thing',
    name: mouse.name,
    description,
    url: `${SITE}/mice/${slug}`,
    image: mouseImageUrl(slug),
    isPartOf: { '@type': 'WebSite', name: 'mouse.rip', url: SITE },
    additionalProperty: properties,
  };
}

export function itemJsonLd(
  item: GameItem,
  context: { contents: ConvertibleRow[]; drops: ItemDropper[] },
  slug: string,
  image?: string,
) {
  const { description } = itemSeo(item, context);
  const stats = (item.has_stats && typeof item.has_stats === 'object' ? item.has_stats : null) as ItemStats | null;
  const bestDrop = context.drops[0];

  const properties = [
    item.classification ? property('Type', item.classification) : null,
    stats?.has_power && stats.power ? property('Power', stats.power) : null,
    stats?.power_type ? property('Power type', powerTypeLabel(stats.power_type)) : null,
    stats?.has_luck && stats.luck ? property('Luck', stats.luck) : null,
    item.is_tradable ? property('Tradable', 'Yes') : null,
    context.contents.length > 0 ? property('Possible rewards', context.contents.length) : null,
    bestDrop
      ? property('Best drop rate', `${bestDrop.drop_likelihood}% (${bestDrop.mouse_name}, ${bestDrop.locations[0]})`)
      : null,
  ].filter(Boolean);

  return {
    '@context': 'https://schema.org',
    '@type': 'Thing',
    name: itemDisplayName(item),
    description,
    url: `${SITE}/items/${slug}`,
    ...(image ? { image } : {}),
    isPartOf: { '@type': 'WebSite', name: 'mouse.rip', url: SITE },
    additionalProperty: properties,
  };
}
