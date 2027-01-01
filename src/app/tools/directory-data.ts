import { getEvent, isEventRunning } from '@/lib/event-records';
import { getLocations, getResourcesByCategory } from '@/lib/site-data';
import { isInternalPath } from '@/utils';
import { interactiveReferences } from '@/lib/reference';
import { toolArt } from '@/components/field-guide/tools';

const aliases: Record<string, string[]> = {
  'catch-rates': ['cre'],
  'best-setup': ['setup optimizer', 'best trap', 'trap upgrade'],
  'map-planner': ['map route'],
  'valour-rift-floors': ['vr', 'vrift'],
  'moussu-picchu-calculator': ['mopi', 'vines', 'potions', 'dragonvine cheese'],
  'bristle-woods-sand-calculator': ['bwr', 'bwrift', 'time sand', 'obelisk'],
  'floating-islands-calculator': ['fi', 'sky glass', 'sky ore', 'curds'],
  'furoma-rift-calculator': ['frift', 'training grounds'],
  'fort-rox-calculator': ['frox'],
  'fiery-warpath-calculator': ['fw', 'warpath', 'charms', 'streaks'],
  'valour-rift-simulator': ['vr', 'vrift', 'vr sim', 'vrift sim', 'cores', 'fragments'],
  'golem-planner': ['gwh', 'golem', 'golems', 'snow golem', 'reinforced ice shards'],
};
const groups = [
  {
    name: 'Hunting',
    ids: [
      'catch-rates',
      'best-setup',
      'mouse-attraction',
      'minlucks',
      'crown-planner',
      'rank-up-calculator',
      'trap-special-effects',
      'trap-progression',
    ],
  },
  { name: 'Maps', ids: ['map-planner', 'scavenger-map-planner', 'map-clues', 'maps-by-clue'] },
  {
    name: 'Loot',
    ids: ['loot-drops', 'convertible-contents', 'convertibles-by-item', 'crafting', 'currencies'],
  },
  {
    name: 'Trackers',
    ids: ['relic-hunter', 'location-timers', 'titles'],
  },
  { name: 'Events', ids: ['golem-planner'] },
];

export function getToolDirectory() {
  const regions = getLocations();
  const winter = isEventRunning(getEvent('great_winter_hunt')!);
  const items = getResourcesByCategory('tool')
    .filter((item) => item.id !== 'golem-planner' || winter)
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
      const region =
        item.id === 'golem-planner'
          ? undefined
          : regions.find((r) => r.locations.some((l) => l.id === item.locations?.[0]));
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
  return {
    items,
    groups: [
      ...groups.filter((group) => group.name !== 'Events' || winter).map((group) => group.name),
      'By region',
      'Other sites',
    ],
  };
}
