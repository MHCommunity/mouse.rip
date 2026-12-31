import { getLocations, getResourcesByCategory } from '@/lib/site-data';
import { isInternalPath } from '@/utils';
import { interactiveReferences } from '@/lib/reference';
import { toolArt } from '@/components/field-guide/tools';

const aliases: Record<string, string[]> = {
  'catch-rates': ['cre'],
  'best-setup': ['setup optimizer'],
  'valour-rift-floors': ['vr', 'vrift'],
  'moussu-picchu-calculator': ['mopi'],
  'bristle-woods-sand-calculator': ['bwr', 'bwrift', 'time sand'],
  'floating-islands-calculator': ['fi'],
  'furoma-rift-calculator': ['frift'],
  'fort-rox-calculator': ['frox'],
  'fiery-warpath-calculator': ['fw', 'warpath'],
  'sunken-city-calculator': ['sc'],
  'bountiful-beanstalk-calculator': ['bb', 'beanstalk'],
  'valour-rift-simulator': ['vr sim', 'vrift sim'],
  'cheese-cost-calculator': ['cheese cost'],
  'profit-per-hunt': ['gph', 'sb per hunt'],
  'golem-planner': ['gwh', 'golem', 'golems', 'snow golem'],
};
const groups = [
  {
    name: 'Hunting',
    ids: [
      'catch-rates',
      'best-setup',
      'upgrade-planner',
      'cheese-cost-calculator',
      'profit-per-hunt',
      'mouse-attraction',
      'minlucks',
      'rank-up-calculator',
      'trap-special-effects',
      'trap-progression',
    ],
  },
  { name: 'Maps', ids: ['map-planner', 'scavenger-map-planner', 'map-clues', 'maps-by-clue'] },
  {
    name: 'Loot',
    ids: [
      'loot-drops',
      'item-farming-planner',
      'convertible-contents',
      'convertibles-by-item',
      'crafting',
      'currencies',
    ],
  },
  {
    name: 'Trackers',
    ids: ['relic-hunter', 'location-timers', 'titles', 'crown-planner'],
  },
  { name: 'Events', ids: ['golem-planner'] },
];

export function getToolDirectory() {
  const regions = getLocations();
  const items = getResourcesByCategory('tool')
    .concat(
      interactiveReferences.map(({ name, description, href, slug }) => ({
        name,
        description,
        url: href,
        id: slug,
        category: 'tool',
      })),
    )
    .map((item) => {
      const region = regions.find((r) => r.locations.some((l) => l.id === item.locations?.[0]));
      const external = isInternalPath(item.url) ? undefined : (item.source ?? new URL(item.url).hostname);
      const group = groups.find((g) => g.ids.includes(item.id));
      return {
        ...item,
        tags: [...(item.tags ?? []), ...(aliases[item.id] ?? []), ...(item.locations ?? [])],
        external,
        region: !external && region ? { id: region.id, name: region.name } : undefined,
        // Game artwork tells one tool from the next. A tool without any keeps its section's icon.
        image: Object.hasOwn(toolArt, item.id)
          ? toolArt[item.id as keyof typeof toolArt]
          : interactiveReferences.find((entry) => entry.slug === item.id)?.image,
        group: external ? 'Other sites' : region ? 'By region' : (group?.name ?? 'Hunting'),
        order: group?.ids.indexOf(item.id) ?? Number.MAX_SAFE_INTEGER,
      };
    })
    .sort((a, b) => a.order - b.order);
  return { items, groups: [...groups.map((group) => group.name), 'By region', 'Other sites'] };
}
