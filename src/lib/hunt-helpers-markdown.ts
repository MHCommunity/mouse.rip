import 'server-only';

import { rankUpRate, wisdomRateLabel } from './rank-up';
import { attractionEvidence } from './attraction';
import type { Catalog } from '@/lib/catch-rate/data';
import { cheeseWays } from '@/lib/cheese-sources';
import { itemPath, type Part } from '@/lib/crafting';
import type { HunterTrap } from '@/lib/hunter-trap';
import { huntsFor, openPlaces, wisdomSpots, type WisdomPlace } from '@/lib/wisdom-spots';
import { formatCount, formatNumber } from '@/utils';
import { join, link, list } from '@/lib/agents/markdown';

const parts = (rows: Part[]) =>
  rows
    .map((part) =>
      part.name === 'Gold'
        ? formatNumber(part.quantity) + ' gold'
        : formatNumber(part.quantity) + ' × ' + link(part.name, itemPath(part.type)),
    )
    .join(', ');

/**
 * The location page's "How to get the cheese" section as Markdown, for the location's .md document. Takes the
 * cheese of each group in "found here", in order, and the location's shop id (its environment id).
 */
export function cheeseSourcesMarkdown(cheeses: (string | null)[], shopId: string): string {
  const rows = cheeseWays(cheeses, shopId);
  if (!rows.length) return '';
  return join(
    '## How to get the cheese',
    ...rows.map(({ cheese, here, shops, recipes, potions }) => {
      const ways = [
        here && 'Buy here: ' + here.price + here.requirement,
        !here &&
          shops.length > 0 &&
          'Buy: ' +
            shops[0].price +
            ' at ' +
            link(shops[0].shop, shops[0].href && shops[0].href + '#shop-' + cheese.type) +
            shops[0].requirement,
        ...recipes.map(
          (recipe) =>
            'Craft ' +
            link(recipe.name, '/reference/crafting?item=' + recipe.type) +
            (recipe.quantity > 1 ? ' (makes ' + formatNumber(recipe.quantity) + ')' : '') +
            ': ' +
            parts(recipe.ingredients),
        ),
        ...potions.map(
          (row) =>
            'Potion: ' +
            link(row.potion.name, itemPath(row.potion.type)) +
            ' + ' +
            parts([row.input]) +
            (row.gold_cost > 0 ? ' + ' + formatNumber(row.gold_cost) + ' gold' : '') +
            ' → ' +
            formatNumber(row.output.quantity) +
            ' × ' +
            cheese.name +
            (row.title ? ' (' + row.title.name + ' and up)' : ''),
        ),
      ].filter((way): way is string => Boolean(way));
      return (
        '### ' +
        link(cheese.name, itemPath(cheese.type)) +
        '\n\n' +
        list(ways.length ? ways : [link('See where ' + cheese.name + ' comes from', itemPath(cheese.type))])
      );
    }),
  );
}

/**
 * The rank-up calculator's "Where to earn wisdom" as lines for its calculator output: the best places open at the
 * title for the trap, with wisdom per hunt and the hunts to the target.
 */
export function wisdomSpotLines(
  catalog: Catalog,
  trap: HunterTrap,
  places: WisdomPlace[],
  {
    titles,
    title,
    needed,
    targetName,
    limit = 5,
    bosses = false,
  }: {
    titles: string[];
    title: string;
    needed: number;
    targetName?: string;
    limit?: number;
    /** Rank stages with only one mouse, such as bosses, too. */
    bosses?: boolean;
  },
): string[] {
  return wisdomSpots(catalog, trap, openPlaces(places, titles, title), { bosses })
    .slice(0, limit)
    .map((spot) => {
      const rate = rankUpRate(spot.wisdom);
      const hunts = huntsFor(needed, rate);
      return (
        link(spot.stage === '-' ? spot.place.name : spot.place.name + ' (' + spot.stage + ')', spot.place.href) +
        ' with ' +
        spot.cheeseName +
        (spot.charmName ? ' and ' + spot.charmName : '') +
        ': ' +
        wisdomRateLabel(rate) +
        ' wisdom per hunt' +
        (hunts !== undefined && needed > 0 && targetName
          ? ', about ' + formatCount(hunts, 'hunt') + ' to ' + targetName
          : '') +
        '. ' +
        attractionEvidence({ total_hunts: spot.sample })
      );
    });
}
