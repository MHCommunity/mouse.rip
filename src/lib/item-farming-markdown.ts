import 'server-only';

import { getCatchRateData } from './game-data';
import { buildCatalog, type Catalog } from './catch-rate/data';
import { hasTrap } from './catch-rate/options';
import { farmableItems, farmingData } from './item-farming';
import {
  bestPerLocation,
  formatPerHunt,
  plannerFromParams,
  plannerToParams,
  rankSpots,
  type OtherSources,
  type Spot,
} from './item-farming-plan';
import { join, link, list, table } from './agents/markdown';
import { percent } from './catch-rate/percent';
import { formatCount, formatNumber } from '@/utils';

const PATH = '/item-farming-planner';

/** Spots a Markdown answer lists. */
const LISTED = 20;

/** A runnable example: 20 Ancient Relics with 20,000 Arcane power and 40 luck. */
export const ITEM_FARMING_EXAMPLE = 'item=ancient-relic-collectible&quantity=20&type=arcane&power=20000&luck=40';

let catalog: Catalog | undefined;

const hunts = (value: number) => (Number.isFinite(value) ? formatNumber(value) : 'never');

function where(spot: Spot) {
  const place = spot.stage !== '-' ? spot.locationName + ' (' + spot.stage + ')' : spot.locationName;
  return [place, spot.cheeseName, spot.charmName].filter(Boolean).join(', ');
}

function from(spot: Spot) {
  const top = spot.mice[0];
  if (!top) return '';
  const others = spot.mice.length > 1 ? ', and ' + formatCount(spot.mice.length - 1, 'other mouse', 'other mice') : '';
  const warnings = [
    spot.fewHunts && 'attraction from ' + formatCount(spot.sample, 'hunt'),
    spot.fewCatches && 'drop rate from ' + formatCount(spot.dropCatches, 'catch', 'catches'),
  ].filter(Boolean);
  return (
    top.name +
    ' (' +
    percent(top.catchRate * 100) +
    ' catch rate, ' +
    percent(top.chance * 100) +
    ' drop chance)' +
    others +
    (warnings.length ? '; ' + warnings.join(', ') + ', small sample' : '')
  );
}

function otherWays(slug: string, others: OtherSources) {
  const rows = [
    others.tradable && link('Buy it on the Marketplace', '/items/' + slug + '#marketplace'),
    ...others.shops
      .slice(0, 3)
      .map(
        (group) =>
          'Sold at ' +
          new Intl.ListFormat('en').format(group.shops.map((shop) => shop.name)) +
          ' for ' +
          group.price +
          (group.requires ? ' (requires ' + group.requires + ')' : ''),
      ),
    ...others.recipes.slice(0, 3).map((recipe) => 'Craft with ' + recipe.name + ': ' + recipe.ingredients),
    ...others.potions
      .slice(0, 2)
      .map((potion) => 'Convert with a potion: ' + potion.text + ' (' + potion.title + ' and up)'),
    others.smashedFrom.length &&
      'Smash ' +
        new Intl.ListFormat('en').format(others.smashedFrom.map((part) => part.name)) +
        ' with the Hunter’s Hammer',
    others.convertibles.length &&
      'Found in ' +
        new Intl.ListFormat('en').format([
          ...others.convertibles.slice(0, 5).map((source) => source.name),
          ...(others.convertibles.length > 5 ? [formatNumber(others.convertibles.length - 5) + ' more'] : []),
        ]),
    others.storePacks && 'In ' + formatCount(others.storePacks, 'MouseHunt Store offer') + ', including past ones',
  ].filter((row): row is string => Boolean(row));
  return rows.length ? '## Other ways to get it\n\n' + list(rows) : '';
}

/**
 * The best places to farm an item, one line each, for the `.well-known/calculate` answer. Undefined when the query
 * names no farmable item or no complete trap.
 */
export function itemFarmingLines(query: URLSearchParams, limit = 10): string[] | undefined {
  const state = plannerFromParams(query);
  const data = state.item ? farmingData(state.item) : undefined;
  if (!data || !hasTrap(state.trap)) return undefined;
  catalog ??= buildCatalog(getCatchRateData());
  const spots = rankSpots(catalog, state.trap, data, { quantity: state.quantity, otherCharms: state.otherCharms });
  const places = bestPerLocation(spots);
  if (!places.length) return ['No hunting spot with attraction data drops ' + data.item.name + ' with this trap.'];
  return [
    formatNumber(state.quantity) + ' × ' + link(data.item.name, '/items/' + data.item.slug) + ', best place first:',
    ...places
      .slice(0, limit)
      .map(
        ({ spot }) =>
          link(where(spot), spot.href) +
          ': ' +
          formatPerHunt(spot.perHunt) +
          ' a hunt, ' +
          hunts(spot.hunts) +
          ' hunts, ' +
          hunts(spot.cheesePieces) +
          ' cheese, from ' +
          from(spot),
      ),
    link('Open this plan', PATH + '?' + plannerToParams(state)),
  ];
}

/**
 * The planner as Markdown. With no query it describes the tool. With an item and a trap (gear or totals, in the
 * catch rate estimator's parameters) it lists the best places to farm the item, as the page does.
 */
export function itemFarmingPlannerMarkdown(query?: URLSearchParams): string {
  const intro =
    'Pick a MouseHunt item and how many you need, then enter your trap. The planner ranks every location, stage, cheese, and charm with attraction data by expected drops per hunt: the sum over the mice there of attraction rate × catch rate × drop chance × average quantity. Each spot shows the hunts and cheese your goal takes and links to the catch rate estimator with that spot filled in.';
  const state = query && plannerFromParams(query);
  const data = state?.item ? farmingData(state.item) : undefined;
  if (!state || !data || !hasTrap(state.trap)) {
    return join(
      intro,
      'Enter `item` as the item page slug, `quantity` for how many you need, and the trap in the [catch rate estimator](/catch-rate-estimator)’s parameters: `type`, `power`, and `luck` for totals, or `weapon`, `base`, and an optional `charm` for gear. Add `charms=mine` to keep to your own charm.',
      '[Run example](' + PATH + '.md?' + ITEM_FARMING_EXAMPLE + ')',
      formatCount(farmableItems().length, 'item') +
        ' have drop records at places with attraction data. Drop rates come from [MHCT](https://www.mhct.win/), and attraction rates from MHCT and [MH-Tools](https://github.com/tsitu/MH-Tools).',
      '[Open the item farming planner](' + PATH + ')',
    );
  }
  catalog ??= buildCatalog(getCatchRateData());
  const spots = rankSpots(catalog, state.trap, data, { quantity: state.quantity, otherCharms: state.otherCharms });
  const name = data.item.name;
  const places = bestPerLocation(spots);
  const body = spots.length
    ? table(
        ['Where', 'Per hunt', 'Hunts for ' + formatNumber(state.quantity), 'Cheese', 'From'],
        places
          .slice(0, LISTED)
          .map(({ spot }) => [
            link(where(spot), spot.href),
            formatPerHunt(spot.perHunt),
            hunts(spot.hunts),
            hunts(spot.cheesePieces),
            from(spot),
          ]),
      )
    : 'No hunting spot with attraction data drops ' + name + ' with this trap.';
  return join(
    '## Where to farm ' + link(name, '/items/' + data.item.slug),
    body,
    'One row for each location: its best stage, cheese, and charm. ' +
      (places.length > LISTED
        ? 'Showing the first ' + LISTED + ' of ' + formatNumber(places.length) + ' locations. '
        : '') +
      'Drop rates are per catch, across every stage and cheese. Spots with a small sample come after the rest.',
    otherWays(data.item.slug, data.others),
    '[Open this plan](' + PATH + '?' + plannerToParams(state) + ')',
  );
}
