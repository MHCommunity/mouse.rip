import type { GameItem, Mouse } from '@/types';
import { cleanDescription } from '@/utils';
import { adventure, titleAchievement } from '../adventures';
import { bestAttractionRow, formatAttractionRate } from '../attraction';
import { locationWithAvailability as area } from '../event-locations';
import {
  getAllGameItems,
  getAllMice,
  getAllMiceGroups,
  getConvertiblesContaining,
  getItemDrops,
  getLocationLoot,
  getMiceForGroup,
  getMiceForRegionName,
  getMouseAttraction,
  getMouseDrops,
  getMouseMaps,
  itemSlug,
  mouseSlug,
} from '../game-data';
import { classificationLabel, itemDisplayName, orderClassifications } from '../item-classifications';
import { itemDetails } from '../item-details';
import { formatChance, formatQuantity } from '../reward-values';
import { origin } from './http';
import { itemPageIndexable } from '../item-index';
import { historicalSources, pastMapSource } from '../item-records';
import { getItemSources, listings, partText, recipes } from '../item-sources';
import { archiveSightings, pastSources } from '../past-sources';
import { effectivePowerRows, powerTypeSetLabel } from '../power-types';
import { references, powerPages } from '../reference';
import { assignmentNotes, researchEnvelopes, researchQuests } from '../research-assignments';
import { getLocation, getLocations, getResourcesByCategory, getTitles } from '../site-data';
import { springEggs } from '../spring-eggs';
import { userscriptTagName, userscriptTagPages } from '../userscript-tags';
import { WISDOM_BY_TITLE } from '../titles';
import { glossaryEntries, currencyEntries } from '@/app/reference/directory-data';
import snapshot from '@/data/generated/snapshot.json';
import type { Page } from './documents';

export const list = (rows: string[]) => rows.map((row) => '- ' + row).join('\n');
const section = (title: string, rows: string[]) => (rows.length ? '## ' + title + '\n\n' + list(rows) : '');
const join = (...parts: (string | undefined | false)[]) => parts.filter(Boolean).join('\n\n');
const link = (title: string, path?: string) => (path ? '[' + title + '](' + path + ')' : title);
const mouseLink = (mouse: Mouse) => link(mouse.name, '/mice/' + mouseSlug(mouse.type));
const itemLink = (item: { name: string; type: string }) => link(itemDisplayName(item), '/items/' + itemSlug(item.type));
const api = 'https://api.mouse.rip';
const sample =
  'Some game data comes from [MH-Tools](https://tsitu.github.io/MH-Tools/). [MHCT](https://mhct.win/) samples reflect recorded hunts. Event access can change. Treat missing records as unknown.';
function mousePage(m: Mouse): Page {
  const rows = getMouseAttraction(m.id);
  const best = bestAttractionRow(rows);
  const setup = (row: typeof best) =>
    row &&
    [
      area(row.location),
      row.stage,
      row.cheese,
      row.charm,
      formatAttractionRate(row.rate) + ' attraction',
      row.total_hunts != null ? row.total_hunts + ' hunts' : 'sample size unknown',
      row.inferredFromCharm ? 'inferred from charm hunts' : '',
    ]
      .filter(Boolean)
      .join(' · ');
  return {
    path: '/mice/' + mouseSlug(m.type),
    title: m.name,
    meta: { game_id: m.id, game_type: m.type, api: api + '/mice/' + m.id },
    body: join(
      [m.group, m.subgroup, m.gold + ' gold', m.points + ' points', m.wisdom + ' wisdom'].filter(Boolean).join(' · '),
      best && 'Suggested hunt — ' + setup(best),
      section(
        'Power types and minimum luck',
        effectivePowerRows(m.effectivenesses, m.minlucks).map(
          (r) =>
            powerTypeSetLabel(r.types) +
            ' · ' +
            r.effectiveness +
            '% effectiveness · ' +
            (r.minluck ? r.minluck + ' luck' : 'threshold unknown'),
        ),
      ),
      'Minimum luck guarantees a catch once attracted. [Estimate a setup](/catch-rate-estimator).',
      section(
        'Where to hunt',
        rows.map((r) => setup(r)!),
      ),
      section(
        'Loot per catch',
        getMouseDrops(m.id).map(
          (r) =>
            link(r.name, r.slug ? '/items/' + r.slug : undefined) +
            ' · ' +
            r.drop_likelihood +
            '% of ' +
            r.catches +
            ' catches · ' +
            r.drops_per_catch +
            ' per catch · ' +
            r.locations.map(area).join(', '),
        ),
      ),
      section(
        'Map sightings',
        getMouseMaps(m.id).map((r) => r.map + ' · ' + r.seen_maps + ' of ' + r.total_maps + ' maps'),
      ),
      cleanDescription(m.description),
      sample,
    ),
  };
}
function itemPage(item: GameItem): Page {
  const { type, id, has_stats: s } = item;
  const src = getItemSources(type);
  const { hunts, pastHunts, contents, packRewards, effect, mapRelations } = itemDetails(item);
  const past = pastSources.get(type);
  const old = archiveSightings.get(type);
  const egg = springEggs.get(type);
  const quest = adventure(item);
  const title = titleAchievement(item);
  const research = researchQuests.get(type) ?? researchEnvelopes.get(type);
  const potion = (row: (typeof src.potionUses)[number]) =>
    partText([row.potion, row.input]) +
    (row.gold_cost > 0 ? ' + ' + row.gold_cost + ' gold' : '') +
    ' → ' +
    partText([row.output]) +
    ' (' +
    (row.title?.name ?? row.title_required) +
    ' and up)';
  const records = api + '/items/' + id;
  return {
    path: '/items/' + itemSlug(type),
    title: itemDisplayName(item),
    meta: { game_id: id, game_type: type, classification: item.classification, api: records, status: item.status },
    body: join(
      cleanDescription(item.description ?? ''),
      item.is_limited_edition && 'Limited edition.',
      s &&
        [
          s.power_type,
          s.has_power && s.power + ' power',
          s.has_power_bonus && s.power_bonus_formatted + ' power bonus',
          s.has_luck && s.luck + ' luck',
          s.has_attraction_bonus && s.attraction_bonus_formatted + ' attraction',
          s.has_cheese_effect && 'Cheese effect — ' + s.cheese_effect,
          s.min_title && 'Requires ' + s.min_title,
          s.has_min_points && s.min_points + ' points required',
        ]
          .filter(Boolean)
          .join(' · '),
      title && title.wisdom + ' wisdom required.',
      quest &&
        [
          quest.archived ? 'Archived adventure' : 'Adventure',
          quest.rank.name,
          ...quest.places.map((p) => p.name),
          ...quest.mice.map((m) => m.name),
        ].join(' · '),
      research &&
        [research.name, ...research.assignments.map(itemLink), assignmentNotes[type]].filter(Boolean).join(' · '),
      egg && ['Spring Egg Hunt', egg.year, egg.instruction, egg.mouse?.name, ...egg.areas].filter(Boolean).join(' · '),
      cleanDescription(item.obtain_hint ?? ''),
      section('How to obtain', [
        ...src.shops.map((row) => area(row.shop) + ' · ' + row.price + row.requirement),
        ...src.store.map((row) => 'Paid store listing · ' + row.name + ' × ' + row.quantity),
        ...src.recipes.map((r) => 'Craft ' + r.quantity + ' with ' + partText(r.ingredients)),
        ...src.madeWithPotion.map(potion),
        ...src.smashedFrom.map((r) => 'Smash ' + itemLink(r) + ' for ' + r.quantity),
        ...getItemDrops(id).map(
          (r) =>
            link(r.mouse_name, '/mice/' + r.mouse_slug) +
            ' · ' +
            r.drop_likelihood +
            '% of ' +
            r.catches +
            ' catches · ' +
            r.drops_per_catch +
            ' per catch · ' +
            r.locations.map(area).join(', '),
        ),
        ...getConvertiblesContaining(id).map(
          (r) => 'Possible reward from ' + link(r.name, r.slug ? '/items/' + r.slug : undefined),
        ),
      ]),
      section('Uses', [
        ...src.ingredientFor.map(
          (r) => 'Craft ' + r.quantity + ' × ' + itemLink(r.result) + ' with ' + partText(r.ingredients),
        ),
        ...src.trades.map((r) => 'Trade for ' + itemLink(r) + ' at ' + area(r.shop) + ' · ' + r.price + r.requirement),
        ...src.potionUses.map(potion),
        ...(src.parts.length ? ['Smash for ' + partText(src.parts)] : []),
        ...mapRelations.map((r) => [r.map.name, itemLink(r.scrollCase), ...r.chests.map(itemLink)].join(' · ')),
      ]),
      effect,
      section(
        'Recorded contents',
        contents.map((r) =>
          [
            link(r.name, r.slug ? '/items/' + r.slug : undefined),
            formatQuantity(r.min, r.max) || 'quantity unknown',
            formatChance(r.chance) || 'chance unknown',
          ].join(' · '),
        ),
      ),
      section(
        packRewards[0]?.quantity ? 'Contents from the in-game listing' : 'Bulk openings (individual odds unknown)',
        packRewards.map(
          (r) => link(r.name, r.slug ? '/items/' + r.slug : undefined) + (r.quantity ? ' × ' + r.quantity : ''),
        ),
      ),
      // Partial setups open the interactive estimator so hunters can choose their own gear.
      section(
        'Hunting locations',
        hunts.map((hunt) => link(area(hunt.name), origin + hunt.href)),
      ),
      pastHunts &&
        section('Past hunts', [
          pastHunts.area +
            ' · ' +
            pastHunts.year +
            ' · attracted mice on ' +
            pastHunts.attracted +
            ' of ' +
            pastHunts.hunts +
            ' hunts without a charm',
          ...pastHunts.mice.map((m) => link(m.name, '/mice/' + mouseSlug(m.type)) + ' · ' + m.seen + ' sightings'),
        ]),
      section(
        'Historical records and notes',
        [
          historicalSources[type],
          pastMapSource(item),
          past && link(past.hint, past.source),
          old && old.name + ' · ' + old.catches + ' recorded catches with this item in ' + old.year,
        ].filter((s): s is string => !!s),
      ),
      [
        link('Source data', records + '/sources'),
        link('Uses', records + '/uses'),
        item.is_tradable && link('Marketplace history', api + '/markethunt/items/' + id),
      ]
        .filter(Boolean)
        .join(' · '),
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
        list(getMiceForGroup(group).map(mouseLink)),
      ),
    );
  add('/mice', 'Mice by group', list(groups.map((g) => link(g.name, '/groups/' + g.id))));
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
            .map((m) => mouseLink(m) + ' · ' + m[key]),
        ),
      )
      .join('\n\n'),
  );
  const types = orderClassifications(getAllGameItems().map((i) => i.classification || 'other'));
  add('/items', 'Items by type', list(types.map((t) => link(classificationLabel(t), '/items/type/' + t))));
  for (const type of types)
    add(
      '/items/type/' + type,
      classificationLabel(type),
      list(items.filter((i) => i.classification === type).map(itemLink)) || 'No detailed records in this category.',
    );
  add('/locations', 'Hunting locations', list(getLocations().map((r) => link(r.name, '/regions/' + r.id))));
  for (const region of getLocations()) {
    add('/regions/' + region.id, region.name, list(region.locations.map((l) => link(l.name, '/locations/' + l.id))));
    for (const { id, name } of region.locations) {
      const location = getLocation(id);
      add(
        '/locations/' + id,
        name,
        join(
          link(region.name, '/regions/' + region.id),
          cleanDescription(location?.description ?? ''),
          section(
            'Mice and recommended bait',
            getMiceForRegionName(name).map((m) => {
              const r = bestAttractionRow(getMouseAttraction(m.id).filter((r) => r.location === name && !r.charm));
              return [
                mouseLink(m),
                r?.cheese,
                r?.stage,
                r && formatAttractionRate(r.rate) + ' attraction',
                r?.total_hunts && r.total_hunts + ' hunts',
              ]
                .filter(Boolean)
                .join(' · ');
            }),
          ),
          section(
            'Loot by best recorded mouse',
            getLocationLoot(name).map(
              (r) =>
                link(r.name, '/items/' + r.slug) +
                ' · ' +
                link(r.mouse_name, '/mice/' + r.mouse_slug) +
                ' · ' +
                r.rate +
                '% of ' +
                r.catches +
                ' catches',
            ),
          ),
          section(
            'Shop',
            listings.filter((r) => r.shop === name).map((r) => itemLink(r) + ' · ' + r.price + r.requirement),
          ),
          sample,
        ),
      );
    }
  }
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
      list(getResourcesByCategory(category).map((r) => link(r.name, r.url) + ' — ' + r.description)),
    );
  }
  add(
    '/titles',
    'Hunter titles',
    list(getTitles().map((t) => t.name + ' · ' + (WISDOM_BY_TITLE[t.id] ?? 'Unknown') + ' wisdom')),
  );
  add(
    '/about',
    'About mouse.rip',
    'Community-built MouseHunt guides, tools, and hunt records. [Source and feedback](https://github.com/MHCommunity/mouse.rip). ' +
      sample,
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
    'power-types': list(powerPages.map((p) => link(p.name, p.href))),
    'trap-progression':
      '[Trap and base progression by rank](/guides/trap-progression) · [Weapons](/items/type/weapon) · [Bases](/items/type/base)',
    mechanics:
      'Cheese, stage, location, and some charms affect which mouse visits. If 90% of hunts attract a mouse and 80% of those visits end in catches, expect about 72 catches per 100 hunts. Power, effectiveness, and luck determine catch probability. Freshness affects bait spoilage after an empty hunt. [Compare setups](/catch-rate-estimator).',
    crafting: list(
      recipes.map((r) => r.quantity + ' × ' + itemLink(r.result) + ' requires ' + partText(r.ingredients)),
    ),
    'hunters-hammer': list(
      items.flatMap((i) => {
        const parts = getItemSources(i.type).parts;
        return parts.length ? [itemLink(i) + ' → ' + partText(parts)] : [];
      }),
    ),
    currencies: currencyEntries()
      .map((entry) =>
        section(
          entry.name,
          (entry.links ?? []).map((trade) => link(trade.name, trade.href)),
        ),
      )
      .join('\n\n'),
    glossary: list(
      glossaryEntries().map(({ name, text, href, detail }) =>
        [name, link(text, href), detail].filter(Boolean).join(' — '),
      ),
    ),
    'spring-egg-hunt': list(items.filter((i) => springEggs.has(i.type)).map(itemLink)),
  };
  for (const r of references) add(r.href, r.name, join(r.description, reference[r.slug]));
  for (const p of powerPages)
    add(
      p.href,
      p.name,
      join(
        p.description,
        section(
          'Weapons',
          items
            .filter((i) => i.classification === 'weapon' && i.has_stats && i.has_stats.power_type === p.slug)
            .map(itemLink),
        ),
        section(
          'Highest effectiveness',
          mice
            .toSorted((a, b) => (b.effectivenesses?.[p.slug] ?? 0) - (a.effectivenesses?.[p.slug] ?? 0))
            .slice(0, 20)
            .map((m) => mouseLink(m) + ' · ' + m.effectivenesses?.[p.slug] + '%'),
        ),
      ),
    );
  for (const page of pages) {
    if (/^\/(items|mice|groups|locations|regions|reference)(\/|$)/.test(page.path))
      page.meta = { snapshot_date: snapshot.date, data_source: api + '/docs', ...page.meta };
  }
  return pages;
}
