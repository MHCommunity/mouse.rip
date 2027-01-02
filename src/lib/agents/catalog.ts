import type { DropSample, GameItem, Mouse } from '@/types';
import { cleanDescription, formatCount, formatNumber, parseItemSet } from '@/utils';
import { wikiUrl } from '@/components/external-refs';
import { adventure, adventures, titleAchievement } from '../adventures';
import { encounterRequirement } from '../encounter';
import { attractionEvidence, bestAttractionRow, formatAttractionRate } from '../attraction';
import { baitNotes } from '../bait-notes';
import { buildCatalog, type Catalog } from '../catch-rate/data';
import { bestSetupLinkFor, estimatorLinkFor } from '../hunt-setup/options';
import { locationWithAvailability as area } from '../event-locations';
import {
  estimatorParamFor,
  getAllGameItems,
  getAllMice,
  getAllMiceGroups,
  getCatchRateData,
  getConvertiblesContaining,
  getGameItemBySlug,
  getItemDrops,
  getMiceForGroup,
  getMiceGroupBySlug,
  getMouseAttraction,
  getMouseDrops,
  getMouseMaps,
  getMouseRanks,
  groupSlugForName,
  itemSlug,
  artworkGallery,
  mousePortraits,
  mouseSlug,
} from '../game-data';
import {
  classificationLabel,
  classificationName,
  itemDisplayName,
  orderClassifications,
} from '../item-classifications';
import { categoryDetail } from '../item-category';
import { itemDetails } from '../item-details';
import { formatChance, formatQuantity } from '../reward-values';
import { origin } from './http';
import { itemPageIndexable } from '../item-index';
import { areaSources, historicalSources, pastMapSource } from '../item-records';
import { itemEnvironments, rankNote, relatedItems, relatedTitle, skinTarget } from '../item-relations';
import { baitSources } from '../economy-data';
import { getItemSources, partText, recipes } from '../item-sources';
import { mapName } from '../map-names';
import { adventureTypesFor, onSiteGuidesFor, powerRank, recipeUnlocksFor } from '../mouse-extras';
import { isRetiredMap } from '../mouse-maps';
import { archiveSightings, pastSourceLabel, pastSources } from '../past-sources';
import { eventPath, getEvent } from '../event-records';
import {
  bestPowerTypes,
  descriptionToParagraphs,
  effectivePowerRows,
  POWER_TYPES,
  powerTypeLabel,
  powerTypeSetLabel,
} from '../power-types';
import { references as referencePages, powerPages } from '../reference';
import { assignmentNotes, researchEnvelopes, researchQuests } from '../research-assignments';
import { browserStorageNote, getResourcesByCategory, getTitles } from '../site-data';
import { eggsByMouse, springEggs, type EggRecord } from '../spring-eggs';
import { titleName } from '../title-details';
import { LOCATION_COUNT, rankUnlocks } from '../location-access';
import { userscriptTagName, userscriptTagPages } from '../userscript-tags';
import { WISDOM_BY_TITLE, WISDOM_ITEM_URL } from '../titles';
import { glossaryEntries } from '@/app/reference/directory-data';
import { gearEffects } from '../gear-effects';
import { GUIDE_BODIES, guideMentions, guideSectionIds } from '../guide-mentions';
import {
  miceAttractedByCharm,
  miceAttractedByCheese,
  spotEstimatorLink,
  type AttractionSpot,
} from '../item-attraction';
import { recipeUnlock, recipesUnlockedBy } from '../recipe-unlocks';
import { evenlyHitMice, groupLocations, groupWeaknesses } from '@/app/groups/[slug]/where-to-hunt';
import snapshot from '@/data/generated/snapshot.json';
import type { Page } from './documents';
import { locationPages } from './location-docs';
import {
  api,
  guideMentionsSection,
  itemLink,
  join,
  link,
  list,
  listFormat,
  mouseLink,
  references,
  sample,
  section,
  table,
  unlockText,
} from './markdown';
import {
  currencies,
  groupMice,
  hunterHammer,
  powerIndex,
  powerPage,
  springEggHunt,
  trapTables,
} from './reference-docs';
import { mechanicsMarkdown } from '../mechanics-markdown';
import { itemTypeTableMarkdown } from '../item-table-markdown';
import { highestPowerMarkdown, mouseFilterLinksMarkdown } from '../mice-filters-markdown';
import { eventPages } from '../events-markdown';
import { itemTools } from '../item-tools';
import {
  chestPastMapsMarkdown,
  mouseNoteMarkdown,
  mouseUpstreamMarkdown,
  powerTypeMasteryMarkdown,
} from '../upstream-markdown';
import { LIBRARY_ENVELOPES, pastMapsForChest } from '../upstream-data';

export { list };

function eggText(egg: EggRecord) {
  const found =
    egg.year && egg.areas.length
      ? (egg.mouse
          ? 'Hunters found this egg while catching the ' + egg.mouse.name + ' in '
          : 'Hunters found this egg in ') +
        listFormat.format(egg.areas) +
        ' during the ' +
        egg.year +
        ' event.'
      : egg.mouse && 'Catch ' + egg.mouse.name + '.';
  return [egg.instruction, found].filter(Boolean).join(' ');
}

/** "12.3% of 1,234 catches, 1.5 per catch, quantity 1–3, in Meadow": one mouse or item drop row. */
function dropText(r: DropSample) {
  const quantity = formatQuantity(r.min, r.max);
  return (
    r.drop_likelihood +
    '% of ' +
    formatCount(r.catches, 'catch', 'catches') +
    (r.pooled ? ' across locations' : '') +
    ', ' +
    r.drops_per_catch +
    ' per catch' +
    (quantity ? ', quantity ' + quantity : '') +
    (r.locations.length ? ', in ' + r.locations.map(area).join(', ') : '')
  );
}

/** What the mouse page says when there's no attraction sample (src/app/mice/[slug]/mouse-data.tsx). */
function specialHunt(m: Mouse) {
  if (m.type === 'relic_hunter') return '';
  if (m.type === 'm400')
    return 'Start the [M400 Hunting Research Assignment](/items/library-m400-assignment-convertible) at the Crystal Library. Collect nine pieces of intel, then travel to the location on your assignment and arm Fusion Fondue.';
  if (m.subgroup === 'Spring Egg Hunt')
    return 'During the [Spring Egg Hunt](/reference/spring-egg-hunt), this mouse can visit on a bonus hunt at your current location. [How bonus hunts work](https://www.mousehuntgame.com/newspost.php?news_post_id=828)';
  if (m.subgroup === 'Prize')
    return '[King’s Giveaway announcement](https://www.mousehuntgame.com/newspost.php?news_post_id=1037)';
  if (['romeno', 'romeo', 'juliyes'].includes(m.type))
    return 'Try Gilded Cheese in the Town of Gnawnia. [MHCT](https://mhct.win/) recorded sightings there in 2026 with no charm armed.';
  return 'No attraction sample for this mouse. [Check recent hunting records](/mouse-attraction)';
}

function noDrops(m: Mouse) {
  if (m.type === 'm400')
    return (
      'Hunters reported 368 M400 catches to [MHCT](https://mhct.win/) from January 1 to December 15, 2026.\n\n' +
      list([
        '[M400 Sandstorm MonstroBot Skin](/items/m400-monstrobot-skin): 72 catches',
        '[M400 Chrome MonstroBot Skin](/items/m400-upgraded-monstrobot-skin): 19 catches',
      ])
    );
  if (['high_roller', 'snooty', 'treasurer'].includes(m.type)) return '[King’s Credits](/items/prize-credit-stat-item)';
  if (m.type === 'mobster') return '[SUPER|brie+](/items/super-brie-cheese)';
  return 'No loot recorded for this mouse.';
}

/** The group page's Where to hunt panel: locations by how many of the group live there, and power types. */
function groupWhereToHunt(group: Parameters<typeof getMiceForGroup>[0]) {
  const mice = getMiceForGroup(group);
  const { locations, unlisted } = groupLocations(mice);
  const weaknesses = groupWeaknesses(mice);
  const even = evenlyHitMice(mice);
  if (!locations.length && !weaknesses.length && !even) return '';
  const minlucks = (power?: string) =>
    origin + '/minlucks?' + new URLSearchParams({ group: group.name, ...(power && { power }) }).toString();
  return join(
    '## Where to hunt',
    locations.length > 0 &&
      '### Locations\n\n' +
        list(
          locations.map(
            (l) =>
              link(
                l.id ? l.name : area(l.name),
                l.id ? '/locations/' + l.id : l.eventArea && '/locations/' + l.eventArea.id,
              ) +
              ': ' +
              formatCount(l.mice, 'mouse', 'mice'),
          ),
        ),
    unlisted > 0 &&
      locations.length > 0 &&
      (unlisted === 1 ? '1 other mouse isn’t' : formatCount(unlisted, 'other mouse', 'other mice') + ' aren’t') +
        ' listed at any location.',
    (weaknesses.length > 0 || even > 0) &&
      join(
        '### Weak to',
        list(
          weaknesses.map(
            ({ type, mice: count }) =>
              link(powerTypeLabel(type), minlucks(type)) + ': ' + formatCount(count, 'mouse', 'mice'),
          ),
        ),
        even > 0 && 'All power types tie for ' + formatCount(even, 'mouse', 'mice') + '.',
      ),
    link('Minlucks for these mice', minlucks()) +
      ', ' +
      link(
        'rank them by points, gold, or wisdom',
        origin + '/mice/rankings?' + new URLSearchParams({ group: group.name }).toString(),
      ),
  );
}

let rateCatalog: Catalog | undefined;
/**
 * Rows in "Mice it attracts", as in src/app/items/[slug]/attracted-mice.tsx. That file loads next/link, which this
 * build can't, so a test keeps the two equal.
 */
export const ATTRACTED_LIMIT = 30;
function artworkSection(kind: 'mice' | 'items', id: number) {
  const gallery = artworkGallery(kind, id);
  if (!gallery) return '';
  return section(
    gallery.title,
    gallery.pictures.map(({ label, src, note, source }) =>
      [link(label, new URL(src, origin).href), note, source && link('Source', source)].filter(Boolean).join(' '),
    ),
  );
}

function mousePage(m: Mouse): Page {
  const rows = getMouseAttraction(m.id);
  const best = bestAttractionRow(rows);
  const groupSlug = groupSlugForName(m.group);
  const group = groupSlug ? getMiceGroupBySlug(groupSlug) : undefined;
  const ranks = getMouseRanks(m.id);
  const drops = getMouseDrops(m.id);
  const maps = getMouseMaps(m.id);
  const egg = eggsByMouse.get(m.type);
  const weak = bestPowerTypes(m.effectivenesses as Record<string, number | undefined>);
  const groupMice = group ? getMiceForGroup(group).filter((other) => other.id !== m.id) : [];
  const subgroupMice = m.subgroup ? groupMice.filter((other) => other.subgroup === m.subgroup) : [];
  const related = (subgroupMice.length >= 4 ? subgroupMice : groupMice).slice(0, 8);
  rateCatalog ??= buildCatalog(getCatchRateData());
  const catalog = rateCatalog;
  const estimator = best && estimatorLinkFor(catalog, m.type, best);
  const bestSetup = best && bestSetupLinkFor(catalog, m.type, best);
  const power = powerRank(catalog.mice.values(), m.type);
  const mentions = guideMentions('mice', mouseSlug(m.type));
  // A guide that links to this mouse is listed under "Mentioned in guides", with its sections, instead.
  const bestSpotGuides = (best ? onSiteGuidesFor(best.location).resources : []).filter(
    (resource) => !mentions.some(({ guide }) => guide.href === resource.url),
  );
  const guideKinds = new Set(bestSpotGuides.map((resource) => resource.category === 'guide'));
  const unlocks = recipeUnlocksFor(m.type);
  const mouseAdventures = adventureTypesFor(m.type)
    .map((type) => getGameItemBySlug(itemSlug(type)))
    .map((item) => item && adventure(item))
    .filter((entry) => entry !== undefined);
  const stat = (key: 'gold' | 'points' | 'wisdom') =>
    formatNumber(m[key]) +
    ' ' +
    key +
    (ranks ? ' (#' + formatNumber(ranks[key]) + ' of ' + formatNumber(ranks.total) + ')' : '');
  const setup = (row: typeof best) =>
    row &&
    [
      area(row.location),
      row.stage,
      row.cheese,
      row.charm,
      formatAttractionRate(row.rate) + ' of attractions',
      attractionEvidence(row),
    ]
      .filter(Boolean)
      .join(', ');
  const paragraphs = descriptionToParagraphs(m.description);
  return {
    path: '/mice/' + mouseSlug(m.type),
    title: m.name,
    meta: { game_id: m.id, game_type: m.type, api: api + '/mice/' + m.id },
    body: join(
      link(m.group, groupSlug && '/groups/' + groupSlug) +
        (m.subgroup ? ' (' + m.subgroup + ')' : '') +
        '. ' +
        [
          stat('points'),
          stat('gold'),
          stat('wisdom'),
          power &&
            formatNumber(power.power) +
              ' power (#' +
              formatNumber(power.rank) +
              ' of ' +
              formatNumber(power.total) +
              ')',
        ]
          .filter(Boolean)
          .join(', ') +
        '.',
      weak.length > 3
        ? (weak.length === POWER_TYPES.length ? 'All power types' : weak.length + ' power types') +
            ' are equally effective.'
        : weak.length > 0 && 'Weak to ' + listFormat.format(weak.map(powerTypeLabel)) + '.',
      paragraphs.length > 0 && '## Description\n\n' + paragraphs.join('\n\n'),
      join(
        '## How to catch it',
        encounterRequirement(m.type),
        best
          ? 'Hunting spot: ' +
              setup(best) +
              (estimator ? '. ' + link(estimator.label, origin + estimator.href) : '') +
              (bestSetup ? '. ' + link('Best setup for this mouse', origin + bestSetup) : '')
          : m.type === 'relic_hunter' &&
              'She moves to a new location every day. [See where she is today](/relic-hunter).',
        list(
          effectivePowerRows(m.effectivenesses, m.minlucks).map(
            (r) =>
              powerTypeSetLabel(r.types) +
              ': ' +
              r.effectiveness +
              '% effectiveness, ' +
              (r.minluck ? formatNumber(r.minluck) + ' minluck' : 'minluck unknown'),
          ),
        ),
        'Minimum luck guarantees a catch on an eligible attraction.' +
          (estimator ? '' : ' [Estimate a setup](/catch-rate-estimator).'),
        best &&
          bestSpotGuides.length > 0 &&
          (guideKinds.size > 1 ? 'Guides and tools' : guideKinds.has(true) ? 'Guides' : 'Tools') +
            ' for ' +
            best.location +
            ': ' +
            bestSpotGuides.map((resource) => link(resource.name, resource.url)).join(', ') +
            '.',
      ),
      rows.length !== 1 &&
        (rows.length
          ? section(
              'Where to find it',
              rows.map((r) => {
                const rate = estimatorLinkFor(catalog, m.type, r);
                return setup(r)! + (rate ? ', ' + link('catch rate', origin + rate.href) : '');
              }),
            )
          : join('## Where to find it', specialHunt(m), mouseNoteMarkdown(m.type))),
      '## What it drops\n\n' +
        (drops.length
          ? list(drops.map((r) => link(r.name, r.slug ? '/items/' + r.slug : undefined) + ': ' + dropText(r)))
          : noDrops(m)),
      egg &&
        '## Spring Egg Hunt\n\n' +
          itemLink({ name: egg.name ?? egg.type, type: egg.type }) +
          (egg.year ? ', recorded in ' + egg.year : ''),
      maps.length > 0 &&
        join(
          section(
            maps.every((r) => isRetiredMap(r.map)) ? 'Found on past maps' : 'Found on maps',
            maps.map(
              (r) => mapName(r.map) + ': ' + formatNumber(r.seen_maps) + ' of ' + formatCount(r.total_maps, 'map'),
            ),
          ),
          best && link('Plan a map with this mouse', origin + '/map-planner?mice=' + m.type),
        ),
      mouseUpstreamMarkdown(m, maps),
      section(
        'Catching it unlocks',
        unlocks.map(
          ({ result, recipes, detail }) =>
            itemLink(result) +
            (recipes.length === 1 && recipes[0] === result.name
              ? ''
              : ' (recipe: ' + listFormat.format(recipes) + ')') +
            (detail ? ': ' + detail : ''),
        ),
      ),
      mouseAdventures.length > 0 &&
        join(
          '## ' + (mouseAdventures.length === 1 ? 'Adventure' : 'Adventures'),
          ...mouseAdventures.map(
            ({ item, rank, places, archived, year }) =>
              'Part of the adventure ' +
              itemLink(item) +
              ' (' +
              (archived ? (year ? 'past adventure, ' + year : 'past adventure') : rank.name + ' and up') +
              '). Locations: ' +
              listFormat.format(places.map((place) => link(place.name, place.slug && '/locations/' + place.slug))) +
              '.',
          ),
        ),
      guideMentionsSection(mentions),
      section(
        'Event portraits',
        mousePortraits(m.id).map(({ label, src }) => link(label, src)),
      ),
      artworkSection('mice', m.id),
      related.length > 0 &&
        join(
          section('More from ' + m.group, related.map(mouseLink)),
          group &&
            groupMice.length > related.length &&
            link('See all ' + group.mouse_ids.length + ' ' + m.group, '/groups/' + group.id),
        ),
      references([
        ['In MouseHunt', 'https://www.mousehuntgame.com/adversaries.php?mouse=' + encodeURIComponent(m.type)],
        ['MHWiki', wikiUrl(m.name)],
        ['MHCT', api + '/mhct-redirect/' + m.id],
      ]),
      sample,
    ),
  };
}
/** The trap progression guide's section for a power type, when it has one, as the item page links it. */
let progressionSections: Set<string> | undefined;
function progressionSection(powerType: string | undefined) {
  if (!powerType) return undefined;
  progressionSections ??= guideSectionIds(GUIDE_BODIES['trap-progression'] ?? '');
  return progressionSections.has(powerType) ? powerType : undefined;
}

/** One row of the item page's "Mice it attracts" table: the mouse at its best spot. */
function attractedRow(mouse: { type: string; name: string }, spot: AttractionSpot, charm: boolean, href?: string) {
  const without =
    spot.withoutCharm === undefined
      ? undefined
      : spot.withoutCharm
        ? formatAttractionRate(spot.withoutCharm)
        : 'not seen';
  return (
    mouseLink(mouse) +
    ': ' +
    [
      area(spot.locationName),
      spot.stage,
      charm ? 'with ' + spot.cheeseName : spot.charmName && 'with ' + spot.charmName,
      formatAttractionRate(spot.rate) + ' of attractions',
      charm && without && 'without the charm: ' + without,
      attractionEvidence({ total_hunts: spot.sample, inferredFromCharm: Boolean(spot.sampleCharmName && !spot.charm) }),
      href && link('check your catch rate', origin + href),
    ]
      .filter(Boolean)
      .join(', ')
  );
}

function itemPage(item: GameItem): Page {
  const { type, id, has_stats: s } = item;
  const src = getItemSources(type);
  const { hunts, pastHunts, contents, packRewards, effect, mapRelations } = itemDetails(item);
  const past = pastSources.get(type);
  const pastEvent = past?.event ? getEvent(past.event) : undefined;
  const old = archiveSightings.get(type);
  const egg = springEggs.get(type);
  const quest = adventure(item);
  const title = titleAchievement(item);
  const research = researchQuests.get(type) ?? researchEnvelopes.get(type);
  const stats = s && typeof s === 'object' ? s : null;
  const ranks = stats ? rankNote(item, stats) : null;
  const estimatorParam = ['weapon', 'base', 'trinket'].includes(item.classification)
    ? estimatorParamFor(type)
    : undefined;
  const skinFor = skinTarget(item);
  const skins = (stats?.has_skins && stats.skins ? stats.skins : [])
    .map((skin) => getGameItemBySlug(itemSlug(skin)))
    .filter((skin): skin is GameItem => Boolean(skin));
  const related = relatedItems(item);
  const environments = quest ? [] : itemEnvironments(item);
  const isCharm = item.classification === 'trinket';
  if (item.classification === 'bait' || isCharm) rateCatalog ??= buildCatalog(getCatchRateData());
  const catalog = item.classification === 'bait' || isCharm ? rateCatalog : undefined;
  const attracted = !catalog
    ? []
    : isCharm
      ? miceAttractedByCharm(catalog, type)
      : miceAttractedByCheese(catalog, type);
  const effects = ['weapon', 'base', 'trinket'].includes(item.classification) ? gearEffects(type) : [];
  // A recipe for this item already shows its unlock under "How to obtain".
  const unlocks = recipesUnlockedBy(type).filter((recipe) => !src.recipes.some((r) => r.type === recipe.type));
  const mentions = guideMentions('items', itemSlug(type));
  // The trap progression guide is organised by power type. A weapon it names is already under "Mentioned in guides".
  const progression =
    item.classification === 'weapon' && !mentions.some(({ guide }) => guide.slug === 'trap-progression')
      ? progressionSection(stats?.power_type)
      : undefined;
  const potion = (row: (typeof src.potionUses)[number]) =>
    partText([row.potion, row.input]) +
    (row.gold_cost > 0 ? ' + ' + formatNumber(row.gold_cost) + ' gold' : '') +
    ' → ' +
    partText([row.output]) +
    ' (' +
    (row.title?.name ?? titleName(row.title_required)) +
    ' and up)';
  const source = areaSources[type];
  const { batches, checkMarket } = baitSources(item);
  const obtain = [
    ...(source
      ? [
          link(source.place, source.href) +
            '. ' +
            source.method +
            (source.tool ? ' ' + link('Queso pump calculator', source.tool) : ''),
        ]
      : []),
    ...(checkMarket
      ? [
          'No potion? Check the Marketplace for listings. ' +
            link('Price history', 'https://markethunt.win/?item_id=' + id),
        ]
      : []),
    ...batches.map((batch) => batch.method + '. ' + batch.price + ' at shop prices' + batch.extra + '.'),
    ...src.shops.map((row) => area(row.shop) + ': ' + row.price + row.requirement),
    ...src.recipes.map((r) => {
      const unlock = recipeUnlock(r.type);
      return 'Craft ' + r.quantity + ' with ' + partText(r.ingredients) + (unlock ? '. ' + unlockText(unlock) : '');
    }),
    ...src.madeWithPotion.map(potion),
    ...(src.store.length ? ['Paid offers include past and seasonal listings. Check availability in-game.'] : []),
    ...src.store.map((row) => 'Paid store listing: ' + row.name + ' × ' + row.quantity),
    ...getItemDrops(id).map((r) => link(r.mouse_name, '/mice/' + r.mouse_slug) + ': ' + dropText(r)),
    ...getConvertiblesContaining(id).map(
      (r) => 'If owned, possible reward from ' + link(r.name, r.slug ? '/items/' + r.slug : undefined),
    ),
    ...src.smashedFrom.map(
      (r) =>
        'Hunter’s Hammer: smash ' +
        itemLink(r) +
        '. You get ' +
        formatNumber(r.quantity) +
        ' × ' +
        item.name +
        '. Smashing consumes the ' +
        r.name +
        '.',
    ),
  ];
  const notes = [
    historicalSources[type],
    pastMapSource(item),
    past &&
      [
        past.hint,
        past.source && link(pastSourceLabel(past.source), past.source),
        pastEvent && link('More ' + pastEvent.name + ' items by year', eventPath(pastEvent) + '#past-items'),
      ]
        .filter(Boolean)
        .join(' '),
    old &&
      old.name +
        ': ' +
        formatCount(old.catches, 'recorded catch', 'recorded catches') +
        ' with this item in ' +
        old.year,
  ].filter((s): s is string => !!s);
  // The item page says so when nothing explains where an item comes from.
  const noSource =
    !obtain.length &&
    !notes.length &&
    !item.obtain_hint &&
    !research &&
    !mapRelations.length &&
    !pastMapsForChest(type).length &&
    !quest &&
    !title &&
    !egg &&
    item.classification !== 'bait';
  const flags = [
    item.is_tradable && 'tradable',
    item.is_givable && 'givable',
    item.is_quantity_limited &&
      (item.quantity_limit === 1
        ? 'one per hunter'
        : item.quantity_limit
          ? 'limited to ' + formatNumber(item.quantity_limit)
          : 'limited quantity'),
  ].filter(Boolean);
  const { description: ownDescription, set: itemSet } = parseItemSet(item.description ?? '');
  const records = api + '/items/' + id;
  return {
    path: '/items/' + itemSlug(type),
    title: itemDisplayName(item),
    meta: { game_id: id, game_type: type, classification: item.classification, api: records, status: item.status },
    body: join(
      link(classificationName(item.classification), '/items/type/' + item.classification) +
        (flags.length ? ': ' + flags.join(', ') : '') +
        '.',
      cleanDescription(ownDescription),
      item.is_limited_edition && 'Limited edition.',
      skinFor && 'A skin for the ' + itemLink(skinFor) + '.',
      stats &&
        [
          stats.power_type &&
            link(
              powerTypeLabel(stats.power_type),
              (POWER_TYPES as readonly string[]).includes(stats.power_type)
                ? '/reference/power-types/' + stats.power_type
                : undefined,
            ),
          stats.has_power && (stats.power_formatted ?? formatNumber(stats.power ?? 0)) + ' power',
          stats.has_power_bonus && stats.power_bonus_formatted + ' power bonus',
          stats.has_luck && (stats.luck_formatted ?? formatNumber(stats.luck ?? 0)) + ' luck',
          stats.has_attraction_bonus && stats.attraction_bonus_formatted + ' attraction',
          stats.has_cheese_effect && 'Cheese effect: ' + stats.cheese_effect,
          stats.min_title && 'requires ' + titleName(stats.min_title) + ' rank',
          stats.has_min_points && formatNumber(stats.min_points ?? 0) + ' points required',
        ]
          .filter(Boolean)
          .join(', '),
      ranks && ranks + '.',
      [
        estimatorParam &&
          link('Try it in the catch rate estimator', origin + '/catch-rate-estimator?' + estimatorParam + '=' + type),
        progression &&
          stats?.power_type &&
          link(
            powerTypeLabel(stats.power_type) + ' trap progression',
            origin + '/guides/trap-progression#' + progression,
          ),
      ]
        .filter(Boolean)
        .join(', '),
      item.classification === 'bait' &&
        !hunts.length &&
        (baitNotes[type]
          ? baitNotes[type] + (type === 'fusion_fondue_cheese' ? ' [How to find M400](/mice/m400)' : '')
          : 'No hunts recorded in the catch rate estimator.'),
      title && formatNumber(title.wisdom) + ' wisdom required.',
      quest &&
        [
          (quest.archived ? 'Archived adventure' : 'Adventure') + ' (' + quest.rank.name + ' rank)',
          'Hunting locations: ' + listFormat.format(quest.places.map((p) => p.name)),
          quest.mice.length && 'Mice to catch: ' + listFormat.format(quest.mice.map((m) => m.name)),
        ]
          .filter(Boolean)
          .join('. ') + '.',
      research &&
        [
          research.name + ': ' + research.assignments.map(itemLink).join(', ') + '.',
          assignmentNotes[type],
          (LIBRARY_ENVELOPES as readonly string[]).includes(type) &&
            link('Mice the research assignments ask for', '/locations/crystal-library#research-tasks'),
        ]
          .filter(Boolean)
          .join(' '),
      (type === 'library_m400_research_quest_item' || type === 'library_m400_assignment_convertible') &&
        link('Where an M400 assignment can send you', '/mice/m400#m400-locations'),
      egg && 'Spring Egg Hunt: ' + eggText(egg),
      !source && cleanDescription(item.obtain_hint ?? ''),
      itemSet &&
        join(
          '## ' + itemSet.name,
          itemSet.required && 'Pieces: ' + itemSet.required + '.',
          list(
            itemSet.bonuses.map(({ pieces, effects }) => 'With ' + pieces + ' pieces: ' + listFormat.format(effects)),
          ),
        ),
      section('How to obtain', obtain),
      noSource &&
        '## How to obtain\n\n' +
          (item.is_tradable
            ? 'Original source unknown. Check the Marketplace for listings. '
            : 'No source recorded. ') +
          link('Check MHWiki', wikiUrl(item.name)),
      section('Uses', [
        ...src.ingredientFor.map(
          (r) => 'Craft ' + r.quantity + ' × ' + itemLink(r.result) + ' with ' + partText(r.ingredients),
        ),
        ...src.trades.map((r) => 'Trade for ' + itemLink(r) + ' at ' + area(r.shop) + ': ' + r.price + r.requirement),
        ...src.potionUses.map(potion),
        ...(src.parts.length
          ? [
              'Hunter’s Hammer: smashing this item consumes it. You get ' +
                partText(src.parts) +
                '. [Look up other parts](/reference/hunters-hammer)',
            ]
          : []),
        ...(src.discards ? ['The Hunter’s Hammer destroys this item and gives no parts.'] : []),
        ...unlocks.map(
          (r) =>
            'Unlocks a recipe: ' +
            link(r.name, origin + '/reference/crafting?item=' + r.type) +
            '. ' +
            unlockText(r.unlock),
        ),
        ...mapRelations.map((r) => r.map.name + ': ' + [itemLink(r.scrollCase), ...r.chests.map(itemLink)].join(', ')),
      ]),
      chestPastMapsMarkdown(type),
      effect,
      section(
        'Recorded contents',
        contents.map(
          (r) =>
            link(r.name, r.slug ? '/items/' + r.slug : undefined) +
            ': ' +
            (formatQuantity(r.min, r.max) || 'quantity unknown') +
            ', ' +
            (formatChance(r.chance) || 'chance unknown'),
        ),
      ),
      section(
        packRewards[0]?.quantity ? 'Contents from the in-game listing' : 'Bulk openings (individual odds unknown)',
        packRewards.map(
          (r) => link(r.name, r.slug ? '/items/' + r.slug : undefined) + (r.quantity ? ' × ' + r.quantity : ''),
        ),
      ),
      attracted.length > 0 &&
        join(
          section(
            'Mice it attracts',
            attracted.slice(0, ATTRACTED_LIMIT).map((mouse) => {
              const best = mouse.spots[0];
              return attractedRow(mouse, best, isCharm, catalog && spotEstimatorLink(catalog, mouse.type, best)?.href);
            }),
          ),
          attracted.length > ATTRACTED_LIMIT &&
            'Showing the top ' + formatNumber(ATTRACTED_LIMIT) + ' of ' + formatNumber(attracted.length) + ' mice.',
        ),
      // Partial setups open the interactive estimator so hunters can choose their own gear.
      section(
        'Hunting locations',
        hunts.map((hunt) => link(area(hunt.name), origin + hunt.href)),
      ),
      pastHunts &&
        section('Past hunts', [
          'Hunters attracted mice on ' +
            formatNumber(pastHunts.attracted) +
            ' of ' +
            formatCount(pastHunts.hunts, 'hunt') +
            ' without a charm (' +
            pastHunts.area +
            ', ' +
            pastHunts.year +
            ')',
          ...pastHunts.mice.map(
            (m) => link(m.name, '/mice/' + mouseSlug(m.type)) + ': ' + formatCount(m.seen, 'attraction'),
          ),
        ]),
      section('Historical records and notes', notes),
      section(
        'Tools',
        itemTools(item).map((tool) => link(tool.name, origin + tool.href)),
      ),
      section(
        'Where to use it',
        environments.map((env) => link(env.name, env.id && '/locations/' + env.id)),
      ),
      effects.length > 0 &&
        join(
          '## Trap effects',
          '[Compare effects across locations](/trap-special-effects)',
          table(
            ['Location', 'Effect'],
            effects.map((row) => [
              link(row.location, row.locationId && '/locations/' + row.locationId),
              row.effects.map(cleanDescription).join(' '),
            ]),
          ),
        ),
      section('Skins', skins.map(itemLink)),
      artworkSection('items', item.id),
      guideMentionsSection(mentions),
      section(relatedTitle(item), related.map(itemLink)),
      [
        link('Source data', records + '/sources'),
        link('Uses', records + '/uses'),
        item.is_tradable && link('Marketplace history', api + '/markethunt/items/' + id),
      ]
        .filter(Boolean)
        .join(', '),
      references([
        ['In MouseHunt', 'https://www.mousehuntgame.com/item.php?item_type=' + encodeURIComponent(type)],
        ['MHWiki', wikiUrl(item.name)],
        ['MHCT', api + '/mhct-redirect-item/' + id],
        ['Markethunt', item.is_tradable && 'https://markethunt.win/?item_id=' + id],
      ]),
      sample,
    ),
  };
}
export function catalogPages(): Page[] {
  const mice = getAllMice();
  const items = getAllGameItems().filter(itemPageIndexable);
  const pages = [...mice.map(mousePage), ...items.map(itemPage)];
  const add = (path: string, title: string, body: string) => pages.push({ path, title, body });
  const groups = getAllMiceGroups();
  for (const group of groups)
    add(
      '/groups/' + group.id,
      group.name,
      join(
        cleanDescription(group.description || group.description_short || ''),
        groupWhereToHunt(group),
        groupMice(group, mouseLink),
      ),
    );
  add(
    '/mice',
    'Mice by group',
    join(
      list(
        groups.map(
          (g) =>
            link(g.name, '/groups/' + g.id) +
            ': ' +
            formatCount(g.mouse_ids.length, 'mouse', 'mice') +
            (g.description_short ? '. ' + cleanDescription(g.description_short) : ''),
        ),
      ),
      mouseFilterLinksMarkdown('/mice'),
    ),
  );
  add(
    '/mice/rankings',
    'Mouse rankings',
    (['gold', 'wisdom', 'points'] as const)
      .map((key) =>
        section(
          'Highest ' + key,
          mice
            .toSorted((a, b) => b[key] - a[key])
            .slice(0, 20)
            .map((m) => mouseLink(m) + ': ' + formatNumber(m[key])),
        ),
      )
      .concat(highestPowerMarkdown())
      .join('\n\n'),
  );
  const types = orderClassifications(getAllGameItems().map((i) => i.classification || 'other'));
  add('/items', 'Items by type', list(types.map((t) => link(classificationLabel(t), '/items/type/' + t))));
  for (const type of types)
    add(
      '/items/type/' + type,
      classificationLabel(type),
      itemTypeTableMarkdown(type) ??
        (list(
          items
            .filter((i) => i.classification === type)
            .map((item) => {
              const { hint } = categoryDetail(item);
              return hint ? itemLink(item) + ' (' + hint + ')' : itemLink(item);
            }),
        ) ||
          'No detailed records in this category.'),
    );
  pages.push(...locationPages());
  pages.push(...eventPages());
  const scripts = getResourcesByCategory('userscript');
  const scriptLink = (s: (typeof scripts)[number]) => link(s.name, '/userscripts/' + s.id);
  for (const s of scripts)
    add(
      '/userscripts/' + s.id,
      s.name,
      join(
        s.description,
        s.tags?.join(', '),
        s.mhImproved && 'Also built into MouseHunt Improved.',
        link(s.source ?? 'Project', s.url),
      ),
    );
  for (const { tag } of userscriptTagPages(scripts))
    add(
      '/userscripts/tags/' + tag,
      userscriptTagName(tag),
      list(scripts.filter((s) => s.tags?.includes(tag)).map(scriptLink)),
    );
  add('/userscripts', 'Userscripts', list(scripts.map(scriptLink)));
  for (const [category, name] of [
    ['guide', 'Guides'],
    ['spreadsheet', 'Spreadsheets'],
    ['extension', 'Extensions'],
  ]) {
    add(
      '/' + category + 's',
      name,
      list(getResourcesByCategory(category).map((r) => link(r.name, r.url) + ': ' + r.description)),
    );
  }
  const unlocks = new Map(rankUnlocks().map((entry) => [entry.rank.id, entry]));
  const unlockRows = (id: string) => {
    const unlock = unlocks.get(id);
    if (!unlock) return '';
    // The game's article, such as "the" in "the Meadow", stays outside the link.
    const place = (l: (typeof unlock.locations)[number]) =>
      (l.article.endsWith(l.name) ? l.article.slice(0, -l.name.length) : '') + link(l.name, '/locations/' + l.id);
    return list([
      unlock.open === LOCATION_COUNT
        ? 'All ' + LOCATION_COUNT + ' locations'
        : unlock.open + ' of ' + LOCATION_COUNT + ' locations',
      ...(unlock.locations.length ? ['Hunt in ' + listFormat.format(unlock.locations.map(place))] : []),
      ...unlock.perks,
    ]);
  };
  const rankAdventures = Map.groupBy(
    adventures(getAllGameItems()).filter((entry) => !entry.archived),
    (entry) => entry.rank.id,
  );
  add(
    '/titles',
    'Hunter titles',
    join(
      'Catch mice to earn [wisdom](' +
        WISDOM_ITEM_URL +
        ') and rank up. The [rank-up calculator](/rank-up-calculator) shows how much more you need.',
      ...getTitles().map((t) =>
        join(
          '## ' + t.name,
          WISDOM_BY_TITLE[t.id] !== undefined ? formatNumber(WISDOM_BY_TITLE[t.id]) + ' wisdom.' : 'Wisdom unknown.',
          rankAdventures.has(t.id) &&
            'Adventures: ' +
              rankAdventures
                .get(t.id)!
                .map((entry) => itemLink(entry.item))
                .join(', ') +
              '.',
          unlockRows(t.id),
        ),
      ),
    ),
  );
  add(
    '/about',
    'About mouse.rip',
    join(
      'MouseHunt players maintain mouse.rip and its [hunting tools](/tools). [Source and feedback](https://github.com/MHCommunity/mouse.rip).',
      sample,
      '## What your browser saves',
      browserStorageNote,
    ),
  );
  add(
    '/mousehunt-improved',
    'MouseHunt Improved',
    join(
      'A browser extension for MouseHunt. [Extensions](/extensions).',
      section('Features also available as userscripts', scripts.filter((s) => s.mhImproved).map(scriptLink)),
    ),
  );
  const reference: Record<string, string> = {
    'power-types': join('[How power affects a catch](/reference/mechanics)', powerIndex()),
    'trap-progression': join(
      'Weapons and bases by the rank that unlocks them, lowest power first. [Compare setups](/best-setup). See also the [trap and base progression guide](/guides/trap-progression), [Weapons](/items/type/weapon), and [Bases](/items/type/base).',
      trapTables(),
    ),
    mechanics: mechanicsMarkdown(),
    crafting: join(
      list(recipes.map((r) => r.quantity + ' × ' + itemLink(r.result) + ' requires ' + partText(r.ingredients))),
      '[Find parts with the Hunter’s Hammer](/reference/hunters-hammer)',
    ),
    'hunters-hammer': join(hunterHammer(), '[Craft with these parts](/reference/crafting)'),
    currencies: currencies(),
    glossary: list(
      glossaryEntries().map(
        ({ name, text, href, detail }) => name + ': ' + [link(text, href), detail].filter(Boolean).join('. '),
      ),
    ),
    'spring-egg-hunt': springEggHunt(),
  };
  for (const r of referencePages) add(r.href, r.name, join(r.description, reference[r.slug]));
  for (const p of powerPages)
    add(p.href, p.name, join(p.description, powerPage(p.slug), powerTypeMasteryMarkdown(p.slug)));
  for (const page of pages) {
    if (/^\/(items|mice|groups|locations|regions|reference)(\/|$)/.test(page.path))
      page.meta = { snapshot_date: snapshot.date, data_source: api + '/docs', ...page.meta };
  }
  return pages;
}
