import mapGroupData from '@/data/generated/map-groups.json';
import libraryData from '@/data/generated/library-assignments.json';
import m400Data from '@/data/generated/m400-locations.json';
import masteryData from '@/data/generated/powertype-mastery.json';
import mouseNoteData from '@/data/mouse-notes.json';
import pastMapData from '@/data/past-maps.json';
import locations from '@/data/locations.json';
import type { PlannerMapGroups } from './upstream-map-match';

// Treasure map groups (MH Improved's map categories), Library research tasks, M400 intel locations, and King's
// Crowns power type mastery from api.mouse.rip (scripts/update-extra-data.js), plus two hand files: notes for the
// mice with no hunting records, and the retired and event maps MHCT lists without a scroll case.

export interface MapGroupMouse {
  id: number;
  /** A narrower condition inside the category, like "Aurora Bocconcini (ABC)". */
  note?: string;
}
export interface MapGroupCategory {
  name: string;
  /** The cheese, stage, or floors the category notes, like "SPS/SRR". */
  subtitle?: string;
  mice: MapGroupMouse[];
}
export type MapGroups = Record<string, MapGroupCategory[]>;

/**
 * The map each upstream group list belongs to, by MHCT's map name, and the location page it covers when the map is
 * hunted in one area.
 */
export const MAP_GROUP_MAPS: Record<string, { map: string; location?: string }> = {
  birthday_2019_gilded: { map: 'Gilded Birthday Event Map' },
  birthday_2021_gilded_party_size: { map: 'Party Size Gilded Birthday Event Map' },
  birthday_f_list: { map: 'Birthday Event Map' },
  bountiful_beanstalk: { map: 'Bountiful Beanstalk Map', location: 'bountiful-beanstalk' },
  cerulean_skyport: { map: 'Cerulean Skyport Map', location: 'cerulean_skyport' },
  corsair_chaser: { map: 'Corsair Chaser Map' },
  draconic_depths: { map: 'Draconic Depths Map', location: 'draconic-depths' },
  farming_and_fishing: { map: 'Farming and Fishing Map' },
  folklore_forest_finale: { map: 'Folklore Forest Finale Map' },
  folklore_forest_grand_tour: { map: 'Folklore Forest Grand Tour Map' },
  folklore_forest_prelude: { map: 'Folklore Forest Prelude Map' },
  fort_rox: { map: 'Fort Rox Map', location: 'fort-rox' },
  halloween_treat_2021: { map: 'Halloween Treat Map' },
  halloween_trick_2021: { map: 'Halloween Trick Map' },
  lunar_new_year_list: { map: 'Lantern Lighter Event Map' },
  m1k_solo: { map: 'M1000 Solo Pursuit Map' },
  naughty_f_list: { map: 'Naughty List' },
  new_years: { map: "New Year's Party Map" },
  nice_f_list: { map: 'Nice List' },
  origin_of_dragons: { map: 'Origin of Dragons Map' },
  queso_canyon_grand_tour: { map: 'Queso Canyon Grand Tour Map' },
  rift_stalkers: { map: 'Rift Stalker Map' },
  rift_walkers: { map: 'Rift Walker Map', location: 'gnawnia-rift' },
  school_of_sorcery: { map: 'School of Sorcery Map', location: 'school-of-sorcery' },
  sky_palace: { map: 'Empyrean Sky Palace Map', location: 'floating-islands' },
  town_of_digby: { map: 'Digby Map', location: 'town-of-digby' },
  valour_rift: { map: 'Valour Rift Map', location: 'valour-rift' },
  warpath: { map: 'Warpath Map', location: 'fiery-warpath' },
  whisker_woods_rift: { map: 'Whisker Woods Rift Map', location: 'whisker-woods-rift' },
};

export const mapGroups = mapGroupData as MapGroups;

export interface MouseMapGroup {
  key: string;
  map: string;
  category: string;
  subtitle?: string;
  note?: string;
}

/** The map categories a mouse is listed under, one per map. */
export function mapGroupsForMouse(id: number, groups: MapGroups = mapGroups): MouseMapGroup[] {
  return Object.entries(groups).flatMap(([key, categories]) => {
    const map = MAP_GROUP_MAPS[key]?.map;
    if (!map) return [];
    for (const category of categories) {
      const entry = category.mice.find((mouse) => mouse.id === id);
      if (entry) return [{ key, map, category: category.name, subtitle: category.subtitle, note: entry.note }];
    }
    return [];
  });
}

/** The map whose groups cover this location page, with its categories. */
export function mapGroupsForLocation(
  locationId: string,
  groups: MapGroups = mapGroups,
): { key: string; map: string; categories: MapGroupCategory[] }[] {
  return Object.entries(MAP_GROUP_MAPS)
    .filter(([key, entry]) => entry.location === locationId && groups[key])
    .map(([key, entry]) => ({ key, map: entry.map, categories: groups[key] }));
}

/** "Dock (SPS/SRR)": the category, and its cheese or stage when it names one. */
export function mapGroupLabel(category: { name: string; subtitle?: string }): string {
  return category.subtitle && category.subtitle !== category.name
    ? `${category.name} (${category.subtitle})`
    : category.name;
}

/** The planner's copy of the groups: just names and mouse ids, small enough to send with the page. */
/** The groups for the map planner, where the page sends them to the browser. */
export function plannerMapGroups(groups: MapGroups = mapGroups): PlannerMapGroups {
  return Object.entries(groups).flatMap(([key, categories]) => {
    const map = MAP_GROUP_MAPS[key]?.map;
    return map
      ? [
          {
            map,
            categories: categories.map(
              (c) => [mapGroupLabel(c), c.mice.map((mouse) => mouse.id)] as [string, number[]],
            ),
          },
        ]
      : [];
  });
}

export interface LibraryTaskItem {
  text: string;
  mouse?: number;
  count?: number;
  location?: string;
  power?: string;
  using?: string;
}
export interface LibraryEnvelope {
  name: string;
  assignments: { name: string; tasks: { title: string; items: LibraryTaskItem[] }[] }[];
}
export const libraryAssignments = libraryData as Record<string, LibraryEnvelope>;

/** The research envelopes and assignments with a task that names this mouse. */
export function libraryTasksForMouse(id: number, data: Record<string, LibraryEnvelope> = libraryAssignments) {
  return Object.entries(data).flatMap(([type, envelope]) => {
    const assignments = envelope.assignments.filter((assignment) =>
      assignment.tasks.some((task) => task.items.some((item) => item.mouse === id)),
    );
    return assignments.length ? [{ type, name: envelope.name, assignments: assignments.map((a) => a.name) }] : [];
  });
}

/** The Library's own envelopes, the ones its assignments are hunted for in the Crystal Library. */
export const LIBRARY_ENVELOPES = [
  'library_intro_research_assignment_convertible',
  'library_research_assignment_convertible',
] as const;

const LOCATION_ALIASES: Record<string, string> = {
  'cursed city': 'lost-city',
  'twisted garden': 'living-garden',
  'sand crypts': 'sand-dunes',
  'ss huntington iv': 'ss-huntington-iv',
};
const locationIds = new Map(
  locations.flatMap((region) => region.locations.map((location) => [location.name.toLowerCase(), location.id])),
);

/** The site's location page id for a place name as the game writes it, including the areas that share a page. */
export function locationIdForName(name: string): string | undefined {
  const key = name.toLowerCase().replaceAll('’', "'");
  return locationIds.get(key) ?? LOCATION_ALIASES[key];
}

export interface M400Location {
  environment: string;
  name: string;
  location?: string;
  mice: number[];
}

/** Where an M400 assignment can send you, and the mice there that carry intel, by name. */
export function m400Locations(data: Record<string, { name: string; mice: number[] }> = m400Data): M400Location[] {
  return Object.entries(data)
    .map(([environment, { name, mice }]) => ({ environment, name, location: locationIdForName(name), mice }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export const powerTypeMastery = masteryData as Record<string, number[]>;

/** The King's Crowns power type masteries a mouse counts toward: a power type, "multi", or "event". */
export function masteryForMouse(id: number, data: Record<string, number[]> = powerTypeMastery): string[] {
  return Object.entries(data).flatMap(([type, ids]) => (ids.includes(id) ? [type] : []));
}

export interface MouseNote {
  where: string;
  source: string;
  event?: string;
}
export const mouseNotes = mouseNoteData as Record<string, MouseNote>;

export interface PastMap {
  map: string;
  event: string | null;
  years?: number[];
  /** "2022-09" or "2021-11": when MHCT's records of it end. */
  retired?: string;
  /** The map the game hands out instead now, by MHCT's name. */
  replacedBy?: string[];
  chests: { type: string; name: string }[];
  source?: string;
  /** Why an entry has nothing else: kept so the list covers every map MHCT has without a scroll case. */
  note?: string;
}
export const pastMaps = pastMapData as PastMap[];
const pastMapsByName = new Map(pastMaps.map((entry) => [entry.map, entry]));

export function pastMap(name: string): PastMap | undefined {
  return pastMapsByName.get(name);
}

/** The past maps that award this chest. */
export function pastMapsForChest(type: string, data: PastMap[] = pastMaps): PastMap[] {
  return data.filter((entry) => entry.chests.some((chest) => chest.type === type));
}

export const EVENT_NAMES: Record<string, string> = {
  birthday: 'MouseHunt Birthday',
  great_winter_hunt: 'Great Winter Hunt',
  halloween: 'Halloween',
  lunar_new_year: 'Lunar New Year',
  valentines: "Valentine's Day",
  spring_egg_hunt: 'Spring Egg Hunt',
  prize: "King's Giveaway",
};

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/**
 * "Halloween 2016 to 2017", or "until November 2021" for a map MHCT stopped seeing then, as much as is known. A map
 * whose name already carries the date ("Elite Map (-09.2022)") doesn't repeat it.
 */
export function pastMapSummary(entry: PastMap): string {
  const years = entry.years?.length
    ? entry.years.length > 1
      ? `${entry.years[0]} to ${entry.years.at(-1)}`
      : String(entry.years[0])
    : '';
  const when = [entry.event ? EVENT_NAMES[entry.event] : '', years].filter(Boolean).join(' ');
  const [year, month] = (/\(-[\d.]+\)$/.test(entry.map) ? undefined : entry.retired?.split('-')) ?? [];
  const retired = year ? `until ${month ? MONTHS[Number(month) - 1] + ' ' : ''}${year}` : '';
  return [when, retired].filter(Boolean).join(', ');
}
