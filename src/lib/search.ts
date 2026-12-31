import { references, powerPages } from './reference';
import { huntToolList } from './hunt-tools';
import { compactSearchText, normalizeSearchText } from './normalize-search-text';
import { getResources, getLocations, getTitles, getEnvironments } from '@/lib/site-data';
import { itemDisplayName, classificationName } from '@/lib/item-classifications';
import miceGroups from '@/data/generated/mice-groups.json';
import locationAbbreviations from '@/data/location-abbreviations.json';
import { itemAbbreviations } from '@/lib/item-abbreviations';
import { loadItemIndex, loadMouseIndex, type IndexedItem, type IndexedMouse } from '@/lib/client-index';
import { bestPowerTypes, minlucksByValue, powerTypeSetLabel } from '@/lib/power-types';
import { itemImageUrl, locationImageUrl, mouseGroupImageUrl, mouseImageUrl, titleImageUrl } from '@/lib/image-urls';
import { TIMER_LOCATION_NAMES } from '@/lib/timer-locations';
import { formatCount } from '@/utils';
import { EVENTS, eventForArea, eventPath } from '@/lib/event-records';
import { EVENT_AREAS, eventAreaImageUrl } from '@/lib/event-locations';

export type SearchGroup = 'Pages' | 'Mice' | 'Groups' | 'Locations' | 'Items' | 'Guides' | 'Resources' | 'Titles';

/** What a record is, finer than its display group: lets "beginner guide" favour guides. */
export type SearchKind =
  | 'page'
  | 'mouse'
  | 'group'
  | 'location'
  | 'item'
  | 'guide'
  | 'tool'
  | 'extension'
  | 'spreadsheet'
  | 'userscript'
  | 'title';

/** The numbers a hunter usually wants from a mouse, so search can answer without a page load. */
export interface MouseAnswer {
  /** Lowest minlucks first, each with the power types that share it. */
  minlucks: { value: number; label: string; types: string[] }[];
  weakTo: string[];
  best?: IndexedMouse['best'];
}

/**
 * A hand-set lean on where a record ranks. See WEIGHTS for the scale the numbers are on.
 */
export interface Weighting {
  /** Added whenever the record is among the results, whatever was searched for. Negative pushes it down. */
  always?: number;
  /**
   * Words this record should be found for, each with what it adds when that word is searched. The word doesn't
   * have to be anywhere in the record's own text: `{ timer: 1200 }` both makes "timers" find it and decides how
   * high. Written as the search stems them: singular, lowercase.
   */
  terms?: Record<string, number>;
}

export interface SearchRecord {
  id: string;
  group: SearchGroup;
  kind: SearchKind;
  mouse?: MouseAnswer;
  title: string;
  subtitle?: string;
  /** A short, highlighted fact shown on the right of the row (e.g. a mouse's minluck). */
  badge?: string;
  href: string;
  external?: boolean;
  image?: string;
  /** A location's game key, which Best setup and the catch rate estimator take as `location`. */
  environment?: string;
  /** Haystack used for matching; normalized together with the query. */
  keywords: string;
  /** A lean set where the record is made, for a whole class of records. WEIGHTS adds to it for single ones. */
  weighting?: Weighting;
}

const PAGE_RECORDS: SearchRecord[] = [
  ...references.map((item) => [item.href, item.name, item.description, item.slug.replaceAll('-', ' ')]),
  // Each power type page lists the mice that count toward its mastery on King's Crowns.
  ...powerPages.map((item) => [
    item.href,
    item.name,
    item.description,
    item.slug.replaceAll('-', ' ') + " power type mastery king's crowns mastery kings crowns",
  ]),
  ['/', 'Home', 'Guides, tools, and resources', 'home start overview'],
  [
    '/mice',
    'Mice and groups',
    'Browse mice by group or power type',
    'mice mouse bestiary stats minluck groups clan tribe mice by location mice by region event mice',
  ],
  [
    '/mice/rankings',
    'Mouse rankings',
    'Rank every mouse by the points, gold, or wisdom it gives, or by its power.',
    'mice rankings ranked most points gold wisdom best highest power mouse power strongest mice',
  ],
  ['/items', 'Items', 'Stats, drop rates, and contents', 'items weapons bases charms cheese collectibles'],
  // Hunters say "cheese" for what the game calls bait. This is the page that lists every one.
  [
    '/items/type/bait',
    'Cheese',
    'Every cheese and other bait, common cheeses first',
    'cheese cheeses bait baits list bait list cheese prices cheese recipes',
  ],
  [
    '/items/type/weapon',
    'Weapons',
    'Every weapon with its power, luck, and power type',
    'weapons traps weapon stats trap power power type traps by power trap luck',
  ],
  ['/items/type/base', 'Bases', 'Every base with its power and luck', 'bases base stats base luck'],
  ['/items/type/trinket', 'Charms', 'Every charm with its power, luck, and effects', 'charms trinkets charm stats'],
  [
    '/locations',
    'Locations',
    'Find a hunting area by region, mouse, or drop',
    'locations regions places hunting areas',
  ],
  ['/guides', 'Guides', 'Walkthroughs and strategy', 'guides walkthrough strategy how to'],
  ['/extensions', 'Extensions', 'Browser add-ons', 'extensions browser add-ons addons'],
  [
    '/mousehunt-improved',
    'MouseHunt Improved',
    'What the extension adds to the game',
    'mousehunt improved mhi mh improved extension install chrome firefox dark mode',
  ],
  ['/tools', 'Tools', 'Calculators and lookups', 'tools calculators simulators lookups'],
  ['/spreadsheets', 'Spreadsheets', 'Community sheets', 'spreadsheets sheets google docs'],
  ['/userscripts', 'Userscripts', 'Scripts for the game UI', 'userscripts scripts tampermonkey'],
  [
    '/minlucks',
    'Minlucks',
    'Minimum luck to guarantee a catch once a mouse is attracted',
    'minluck minlucks luck catch rate power type mouse mouse power minluck by location',
  ],
  [
    '/titles',
    'Titles and ranks',
    'See what each title unlocks and how much wisdom it takes.',
    'titles ranks wisdom novice fabled',
  ],
  ['/relic-hunter', 'Relic Hunter', "Where she's hiding and her riddles", 'relic hunter riddle hint'],
  [
    '/trap-special-effects',
    'Trap effects',
    'Check where your weapon, base, or charm gives a bonus.',
    'trap base special effects bonus location',
  ],
  ['/valour-rift-floors', 'Valour Rift floors', 'Which floor comes next', 'valour rift floors tower eclipse'],
  [
    '/valour-rift-simulator',
    'Valour Rift simulator',
    'Simulate a Valour Rift run: floor reached, chance at each Eclipse, and Cores or Fragments',
    "valour rift simulator vr sim vrift sim vr simulator uu run ultimate umbra te simulator eclipse prestige push simulator re's sim aaron's sim",
  ],
  [
    '/essence-calculator',
    'Essence calculator',
    'Living Garden essences',
    'essence calculator living garden aleth ber cynd icuri',
  ],
  [
    '/catch-rate-estimator',
    'Catch rate estimator',
    'Your catch rate for every mouse',
    'catch rate estimator cre chance setup trap power luck minluck gold points wisdom per hunt lgs lucky golden shield aura',
  ],
  [
    '/best-setup',
    'Best setup',
    'Rank traps by catches, points, or gold',
    'best setup trap weapon base charm optimal which trap most gold points profit',
  ],
  [
    '/upgrade-planner',
    'Upgrade planner',
    'The next weapon and base to buy for your rank and gold',
    'upgrade planner what should i buy what to buy next next trap next weapon next base trap upgrade gear upgrade shop buy trap',
  ],
  [
    '/cheese-cost-calculator',
    'Cheese cost calculator',
    'What a piece of cheese costs in gold and SUPER|brie+',
    'cheese cost calculator price gold sb super brie potion recipe craft runic ancient rumble checkmate fusion fondue how much does cheese cost',
  ],
  [
    '/profit-per-hunt',
    'Profit per hunt',
    'Where your trap earns the most gold',
    'profit per hunt gold per hunt sb per hunt farm gold money loot value markethunt where to farm sb best place for gold',
  ],
  [
    '/crown-planner',
    'Crown planner',
    'Mice closest to a King’s Crown and where to hunt them',
    'crown planner solver kings crowns king’s crown bronze silver gold platinum diamond catches catch count collector mhi crown tracker tsitu',
  ],
  ...huntToolList.map((tool) => ['/' + tool.slug, tool.title, tool.description, `mhct ${tool.alias}`]),
  [
    '/map-planner',
    'Map planner',
    'Find hunting spots for the mice on your map.',
    'treasure map planner plan mice solver route mhct map helper whole map catch rate map map with my trap',
  ],
  [
    '/item-farming-planner',
    'Item farming planner',
    'Where to farm an item with your trap, and the hunts and cheese it takes',
    'item farming planner farm farming where to farm where to get loot planner drop planner hunts for item item drops per hunt farm calculator',
  ],
  [
    '/rank-up-calculator',
    'Rank-up calculator',
    'Wisdom to your next title',
    'rank up title wisdom calculator next rank where to hunt for wisdom best wisdom per hunt wisdom farming rank up fast',
  ],
  [
    '/queso-pump-calculator',
    'Queso pump calculator',
    'Collecting Nachore for the Queso River pump',
    'queso pump calculator geyser river',
  ],
  [
    '/moussu-picchu-calculator',
    'Moussu Picchu calculator',
    'Dragon Scale and Dragonvine planning',
    'moussu picchu mopi calculator dragonvine dragon scale wind rain storm',
  ],
  [
    '/floating-islands-calculator',
    'Floating Islands calculator',
    'Island run and reroll planning',
    'floating islands calculator sky glass sky ore warden island board reroll oculus',
  ],
  [
    '/bristle-woods-sand-calculator',
    'Bristle Woods Rift sand calculator',
    'Time Sand planning for the Acolyte Chamber',
    'bristle woods rift bwr sand time sand calculator acolyte chamber absolute acolyte aa obelisk',
  ],
  [
    '/fort-rox-calculator',
    'Fort Rox calculator',
    'Night and upgrade planning',
    'fort rox frox calculator howlite bloodstone wall ballista cannon moat night dawn',
  ],
  [
    '/furoma-rift-calculator',
    'Furoma Rift calculator',
    'Pagoda cycle, battery, and Enerchi planning',
    'furoma rift calculator pagoda battery enerchi battery fragments cycle droid repair',
  ],
  [
    '/fiery-warpath-calculator',
    'Fiery Warpath calculator',
    'Wave, streak, and Warpath charm planning',
    'fiery warpath fw calculator wave streak warmonger theurgy warden warpath charm super warpath commander gargantua caravan guard crimson commander marching flame warpath victory',
  ],
  [
    '/sunken-city-calculator',
    'Sunken City calculator',
    'Dive depth, oxygen, and treasure planning',
    'sunken city sc calculator dive depth oxygen canister water jet smart water jet anchor ultimate anchor oxygen burst golden anchor treasure sand dollar barnacle mouse scale coral zone',
  ],
  [
    '/bountiful-beanstalk-calculator',
    'Bountiful Beanstalk calculator',
    'Beans, harps, eggs, and Fabled Fertilizer per castle run',
    'bountiful beanstalk bb calculator castle clouds giant noise beanster royal lavish leaping golden goose egg harp fabled fertilizer tall vine',
  ],
  [
    '/golem-planner',
    'Golem planner',
    'Snow Golem rewards by location and level',
    'golem golems snow golem gwh great winter hunt hailstone reinforced ice shard magical holiday hat scarf reward track',
  ],
  [
    '/events',
    'Events',
    'Each MouseHunt event: when it runs, its areas, mice, items, shops, and past years',
    "events event seasonal gwh great winter hunt halloween birthday seh spring egg hunt lny lunar new year ronza king's giveaway valentine's new year's tmmp treasure map mega party big jaq farm to table",
  ],
  // The home page's "Location timers" strip is the one place every rotating location's timer is together.
  [
    '/#timers-heading',
    'Location timers',
    'Stage changes and daily reset',
    'timers timer countdown right now tide season open closed forbidden grove balack cove seasonal garden toxic spill',
  ],
  ['/agents', 'Data and agents', 'Markdown pages and game data', 'api agent markdown openapi mcp webmcp developers'],
  ['/about', 'About', "What's on the site and how to get involved", 'about contact info'],
].map(([href, title, subtitle, keywords]) => ({
  id: `page-${href}`,
  group: 'Pages' as const,
  kind: 'page' as const,
  title,
  subtitle,
  href,
  keywords: `${title} ${subtitle} ${keywords}`.toLowerCase(),
}));

/** What hunters call locations and regions for short, by name, each written as they write it ("BWR", "MoPi"). */
const LOCATION_ABBREVIATIONS: Record<string, string[]> = locationAbbreviations;

/**
 * Each abbreviation and the names it stands for, as searched. A name it's the first abbreviation of comes before one
 * it's a second name for: "SC" is Sunken City before it's the Sand Crypts at Sand Dunes. Matched like any other
 * shorthand, so "bwr" finds the Bristle Woods Rift guide and calculator too, and the location first.
 */
const LOCATION_SHORTHAND = new Map<string, string[]>();
for (const { name, abbreviation } of Object.entries(LOCATION_ABBREVIATIONS)
  .flatMap(([name, abbreviations]) => abbreviations.map((abbreviation, position) => ({ name, abbreviation, position })))
  .sort((a, b) => a.position - b.position)) {
  const key = abbreviation.toLowerCase();
  LOCATION_SHORTHAND.set(key, [...(LOCATION_SHORTHAND.get(key) ?? []), normalizeSearchText(name)]);
}

/** A location's abbreviation beside its name, unless it only shortens the name ("Lab"). */
function locationBadge(name: string): string | undefined {
  const [abbreviation] = Object.hasOwn(LOCATION_ABBREVIATIONS, name) ? LOCATION_ABBREVIATIONS[name] : [];
  if (!abbreviation || compactSearchText(name).includes(abbreviation.toLowerCase())) return undefined;
  return abbreviation;
}

function mouseAnswer(mouse: IndexedMouse): MouseAnswer {
  const minlucks = minlucksByValue(mouse.minlucks).map(({ value, types }) => ({
    value,
    label: powerTypeSetLabel(types),
    types,
  }));
  return { minlucks, weakTo: bestPowerTypes(mouse.eff), best: mouse.best };
}

export function toMouseRecord(mouse: IndexedMouse): SearchRecord {
  const subtitle =
    mouse.group && mouse.subgroup ? `${mouse.group} (${mouse.subgroup})` : mouse.group || mouse.subgroup || undefined;
  const answer = mouseAnswer(mouse);
  const lowest = answer.minlucks[0];
  return {
    id: `mouse-${mouse.id}`,
    group: 'Mice',
    kind: 'mouse',
    title: mouse.name,
    subtitle,
    badge: lowest ? `Minluck ${lowest.value} (${lowest.label})` : undefined,
    mouse: answer,
    href: `/mice/${mouse.type.replaceAll('_', '-')}`,
    image: mouseImageUrl(mouse.type),
    keywords:
      `${mouse.name} ${mouse.abbreviated_name ?? ''} ${mouse.group} ${mouse.subgroup ?? ''} mouse`.toLowerCase(),
  };
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** What hunters call the events for short. */
const EVENT_ABBREVIATIONS: Record<string, string> = {
  great_winter_hunt: 'gwh',
  spring_egg_hunt: 'seh',
  lunar_new_year: 'lny',
  treasure_map_mega_party: 'tmmp',
  birthday: 'mh birthday sb+ factory',
  kings_giveaway: 'kg',
  halloween: 'gloomy greenwood',
};

/**
 * Event areas and event pages are open a few weeks a year, so on a tie they come after the items and locations
 * hunters use all year ("brei" is Brie Cheese before the SUPER|brie+ Factory). An area comes before its event page
 * when they share a name, as Ronza's does.
 */
const EVENT_AREA_WEIGHT = -30;
const EVENT_WEIGHT = -40;

/** Other names for the event areas. */
const EVENT_AREA_NAMES: Record<string, string> = {
  'super-brie-factory': 'sb factory super brie factory',
  'ronzas-traveling-shoppe': "ronza's shoppe",
};

/** Words hunters search the site's own guides by, beyond their names and descriptions, by resource id. */
const GUIDE_KEYWORDS: Record<string, string> = {
  'floating-islands-guide': 'fi sky palace oculus paragon warden',
  'queso-canyon-guide': 'qc queso nachore geyser kalor inferna pump',
  'furoma-rift-guide': 'frift f-rift pagoda enerchi battery mynorca',
  'sunken-city-guide': 'sc dive oxygen tritus fishy fromage',
  'folklore-forest-guide':
    'ff folklore foreword farm prologue pond toc table of contents mythweaver gnawbel school of sorcery sos draconic depths afterword acres epilogue falls conclusion cliffs',
  'rift-progression-guide':
    'rift route riftwalker riftstalker rift set gnawnia rift burroughs rift whisker woods rift wwr furoma rift null gauntlet rift detector',
  'seasonal-garden-and-zugzwangs-tower-guide':
    'sg seasonal garden zt zugzwang zzt crystal library cl amplifier checkmate chess master zurreal',
  'sandtail-desert-guide':
    'lg living garden twisted garden tg lost city lc cursed city cc sand dunes sd sand crypts twisted carmine essence pouring salt',
  'bountiful-beanstalk-guide': 'bb beanstalk castle in the clouds giant beanster magic bean tall vine kingbot',
  'great-winter-hunt-guide': 'gwh golems frost king captain crook winter sky raid pecan pecorino',
  'treasure-maps-guide':
    'treasure map maps scroll case map dust rare map dust dusting leech snipe relic hunter map chest slayer map chrome map rainbow map',
  'cheese-crafting-guide':
    'cheese recipe craft cheese potion cheese potion how to make cheese rumble checkmate runic ancient gnarled havarti fusion fondue beanster',
  'halloween-guide': 'hween gloomy greenwood baba gaga evil extract cauldron',
  'birthday-guide': 'super brie factory sb factory vincent coggy colby bday',
  'lunar-new-year-guide': 'lny lantern dumpling nian gao’da',
  'spring-egg-hunt-guide': 'seh chocolatonium eggscavator eggs',
  'kings-giveaway-guide': 'kg prize mice mystery prize pack king’s vault',
  'valentines-guide': 'cupid romeo juliyes gilded cheese',
  'treasure-map-mega-party-guide': 'tmmp map party double map slots',
};

/** Extra words for pages whose records are built from other lists. */
const PAGE_KEYWORDS: Record<string, string> = {
  '/reference/mechanics':
    'power bonus rift set bonus riftstalker aura codex lucky golden shield lgs attraction bonus freshness cheese effect minluck formula catch rate formula',
};

let staticRecords: SearchRecord[] | null = null;

/** A page's name as the site lists it, for code that has only the address. */
export function pageTitle(href: string): string | undefined {
  return getStaticSearchRecords().find((record) => record.href === href)?.title;
}

/** Records for everything except mice — cheap to build and bundle. */
export function getStaticSearchRecords(): SearchRecord[] {
  if (staticRecords) return staticRecords;

  // Copies, since an on-site tool's listing adds its words to them below.
  const records: SearchRecord[] = PAGE_RECORDS.map((record) => ({ ...record }));
  const pageByHref = new Map(records.map((record) => [record.href, record]));

  for (const group of miceGroups as {
    id: string;
    name: string;
    description_short?: string;
    banner?: string;
    mouse_ids: number[];
  }[]) {
    records.push({
      id: `group-${group.id}`,
      group: 'Groups',
      kind: 'group',
      title: group.name,
      subtitle: formatCount(group.mouse_ids.length, 'mouse', 'mice'),
      href: `/groups/${group.id}`,
      image: mouseGroupImageUrl(group.id),
      keywords: `${group.name} ${group.description_short ?? ''} group mice clan tribe`.toLowerCase(),
    });
  }

  for (const region of getLocations()) {
    records.push({
      id: `region-${region.id}`,
      group: 'Locations',
      kind: 'location',
      title: region.name,
      subtitle: `Region with ${region.locations.length} locations`,
      badge: locationBadge(region.name),
      href: `/regions/${region.id}`,
      keywords: `${region.name} region ${region.locations.map((location) => location.name).join(' ')}`.toLowerCase(),
    });
  }

  const envByName = new Map(getEnvironments().map((env) => [env.name, env]));
  for (const region of getLocations()) {
    for (const location of region.locations) {
      const env = envByName.get(location.name);
      records.push({
        id: `location-${location.id}`,
        group: 'Locations',
        kind: 'location',
        title: location.name,
        subtitle: region.name,
        badge: locationBadge(location.name),
        href: `/locations/${location.id}`,
        image: locationImageUrl(location.id),
        environment: env?.id,
        keywords: `${location.name} ${region.name} ${env?.description ?? ''} location area region`.toLowerCase(),
        // Their pages show the stage that's on now and what's coming up.
        weighting: TIMER_LOCATION_NAMES.includes(location.name)
          ? { terms: { timer: TIMER_LOCATION_WEIGHT } }
          : undefined,
      });
    }
  }

  for (const event of EVENTS) {
    records.push({
      id: `page-${eventPath(event)}`,
      group: 'Pages',
      kind: 'page',
      title: event.name,
      subtitle: 'Event',
      href: eventPath(event),
      keywords: `${event.name} ${EVENT_ABBREVIATIONS[event.id] ?? ''} event`.toLowerCase(),
      weighting: { always: EVENT_WEIGHT },
    });
  }

  for (const area of EVENT_AREAS) {
    const event = eventForArea(area.environmentId);
    records.push({
      id: `location-${area.id}`,
      group: 'Locations',
      kind: 'location',
      title: area.name,
      subtitle: event ? `${event.name} area` : 'Event area',
      href: `/locations/${area.id}`,
      image: eventAreaImageUrl(area.environmentId),
      environment: area.environmentId,
      keywords:
        `${area.name} ${area.miceRegion} ${EVENT_AREA_NAMES[area.id] ?? ''} ${event?.name ?? ''} event area location`.toLowerCase(),
      weighting: { always: EVENT_AREA_WEIGHT },
    });
  }

  for (const item of getResources()) {
    const isGuide = item.category === 'guide';
    // Userscripts always resolve to their on-site detail page, like the Item card.
    const href = item.category === 'userscript' ? `/userscripts/${item.id}` : item.url;
    const keywords =
      `${item.name} ${item.description} ${item.category} ${item.source ?? ''} ${(item.tags ?? []).join(' ')} ${GUIDE_KEYWORDS[item.id] ?? ''}`.toLowerCase();
    // The site's own tools are listed as resources too. One result per page: the listing's words go on the page's.
    const page = pageByHref.get(href);
    if (page) {
      page.keywords = `${page.keywords} ${keywords}`;
      continue;
    }
    records.push({
      id: `item-${item.category}-${item.id}`,
      group: isGuide ? 'Guides' : 'Resources',
      kind: item.category as SearchKind,
      title: item.name,
      subtitle: isGuide ? 'Guide' : capitalize(item.category),
      href,
      external: /^https?:/i.test(href),
      keywords,
    });
  }

  for (const title of getTitles()) {
    records.push({
      id: `title-${title.id}`,
      group: 'Titles',
      kind: 'title',
      title: title.name,
      subtitle: 'Rank',
      // Each rank has its own entry on the Titles page.
      href: `/titles#${title.id}`,
      image: titleImageUrl(title.id),
      keywords: `${title.name} title rank wisdom`.toLowerCase(),
    });
  }

  for (const record of records) {
    const more = Object.hasOwn(PAGE_KEYWORDS, record.href) ? PAGE_KEYWORDS[record.href] : undefined;
    if (more) record.keywords = `${record.keywords} ${more}`.toLowerCase();
  }

  staticRecords = records;
  return records;
}

/** Everyday words for the game's item classifications ("bait" is what hunters call cheese). */
const CLASSIFICATION_TERMS: Record<string, string> = {
  bait: 'cheese',
  weapon: 'trap',
  trinket: 'charm',
  convertible: 'chest box bundle open',
  skin: 'trap skin',
};

/**
 * Typing an item's abbreviation is nearly as good as typing its whole name: just under it, and under a page's
 * own shorthand ("tse" is the special effects page before it's the Toxic Spill Egg). When a trap and its upgrade
 * kit share one, the shorter name, the trap, comes first.
 */
const ABBREVIATION_WEIGHT = 950;
/**
 * Traps and bases come first among items sharing an abbreviation: "dsc" is the Dragon Slayer Cannon before its
 * trap parts or the Digby Scroll Case, enough to beat a listed term's extra keyword match and no more.
 */
const TRAP_ABBREVIATION_BONUS = 20;
/**
 * Initials that spell a word in an item name, or an abbreviation that's a word in a page title ("best" for the
 * Blazing Ember Spear Trap, against Best setup), still find the item, just not ahead of anything else.
 */
const WORD_INITIALS_WEIGHT = 0;

/** Words that name a kind of item ("charm", "base"), never one item. */
const ITEM_KIND_WORDS = new Set(
  [...Object.keys(CLASSIFICATION_TERMS), ...Object.values(CLASSIFICATION_TERMS)].flatMap((words) => words.split(' ')),
);

/** Kinds of item whose initials hunters actually say ("SSDB", "EPCT"), so they're worth showing as a badge. */
const INITIALS_SHOWN = new Set(['weapon', 'base']);

const compact = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Every word in the site's own page titles, so a listed abbreviation that's also one of them doesn't outrank the page. */
const PAGE_TITLE_WORDS = new Set(PAGE_RECORDS.flatMap((record) => record.title.toLowerCase().split(/[^a-z0-9]+/)));

/**
 * @param words Every word in the item names. Initials that spell one still find the item, but don't put it above
 *   things named with the word.
 */
function toGameItemRecord(item: IndexedItem, words: Set<string> = new Set()): SearchRecord {
  const found = itemAbbreviations(item.type, item.name);
  const listed = found.listed;
  // MH Improved's list tags some traps and bases with "charm" as a cross-reference, not a name for them; matched
  // like an abbreviation, it put Ice Blaster ahead of every actual charm.
  const terms = found.terms.filter((term) => !ITEM_KIND_WORDS.has(term));
  const name = compact(item.name);
  const weights = Object.fromEntries(
    terms
      // "fulmina" is a fine way to find Ful'Mina's Gift, but it's spelling the name, not abbreviating it, and
      // shouldn't put the gift above Ful'Mina herself.
      .filter((term) => /^[a-z0-9]+$/.test(term) && !name.includes(term))
      .map((term) => [
        term,
        (!listed && words.has(term)) || PAGE_TITLE_WORDS.has(term)
          ? WORD_INITIALS_WEIGHT
          : ABBREVIATION_WEIGHT + (INITIALS_SHOWN.has(item.classification) ? TRAP_ABBREVIATION_BONUS : 0),
      ]),
  );
  // Only a real abbreviation is worth a badge: not one that spells the name out, nor initials of a kind of item
  // nobody abbreviates.
  const badge =
    listed || INITIALS_SHOWN.has(item.classification) ? terms.find((term) => !name.includes(compact(term))) : undefined;
  return {
    id: `gameitem-${item.id}`,
    group: 'Items',
    kind: 'item',
    title: itemDisplayName(item),
    subtitle: classificationName(item.classification),
    // The abbreviation beside the full name is the definition, for anyone who searched the short form.
    badge: badge?.toUpperCase(),
    href: `/items/${item.type.replaceAll('_', '-')}`,
    image: itemImageUrl(item.type),
    keywords:
      // Listed terms are matched like words in the name. Initials only count typed whole, through the weights:
      // as text, "relc" would be inside some item's initials and stop "relc hunter" being read as a typo.
      `${itemDisplayName(item)} ${listed ? terms.join(' ') : ''} ${item.classification} ${CLASSIFICATION_TERMS[item.classification] ?? ''} ${(item.tags ?? []).join(' ')} item`.toLowerCase(),
    weighting: Object.keys(weights).length > 0 ? { terms: weights } : undefined,
  };
}

/**
 * Game items and mice are numerous, so their indexes load lazily on first
 * search — from the same shared chunks the /items and /mice
 * browsers use, so whichever comes first pays for both.
 */
let gameItemRecords: Promise<SearchRecord[]> | undefined;

export function gameItemRecordsFor(items: IndexedItem[]) {
  const words = new Set(items.flatMap((item) => item.name.toLowerCase().split(/[^a-z0-9]+/)));
  return items.map((item) => toGameItemRecord(item, words));
}

export function loadGameItemRecords(): Promise<SearchRecord[]> {
  // Built once: the search dialog asks on every open, and expanding 4,000 items' abbreviations isn't free.
  gameItemRecords ??= loadItemIndex().then(gameItemRecordsFor, (error: unknown) => {
    // A failed load is retried on the next open.
    gameItemRecords = undefined;
    throw error;
  });
  return gameItemRecords;
}

export function loadMouseRecords(): Promise<SearchRecord[]> {
  return loadMouseIndex().then((mice) => mice.map(toMouseRecord));
}

export { normalizeSearchText };

// Records never change once built, so normalize each one once rather than on
// every keystroke across thousands of records.
const normalizedRecords = new WeakMap<
  SearchRecord,
  { keywords: string; title: string; compactTitle: string; titleWords: string[] }
>();

function normalizedRecord(record: SearchRecord) {
  let normalized = normalizedRecords.get(record);
  if (!normalized) {
    const title = normalizeSearchText(record.title);
    // "fulmina" should find Ful'Mina and "ss huntington" S.S. Huntington IV, so the name also goes in with its
    // apostrophes dropped and its initials joined. No lookbehind: Safari before 16.4 can't parse one.
    const joined = /['‘’.]/.test(record.title)
      ? ` ${normalizeSearchText(record.title.replace(/['‘’]/g, '').replace(/(\p{L})\./gu, '$1'))}`
      : '';
    normalized = {
      // Leading space so word-start checks can look for " token".
      keywords: ` ${normalizeSearchText(`${record.title} ${record.keywords}`)}${joined}`,
      title,
      compactTitle: title.replaceAll(' ', ''),
      titleWords: title.split(' '),
    };
    normalizedRecords.set(record, normalized);
  }
  return normalized;
}

/** Words that say what kind of thing is wanted rather than what it's called. */
const KIND_WORDS: Record<string, SearchKind[]> = {
  mouse: ['mouse'],
  mice: ['mouse'],
  // "glazy minluck" asks for the mouse, whose result shows its minluck. "minluck" alone finds the Minlucks page.
  minluck: ['mouse'],
  minlucks: ['mouse'],
  item: ['item'],
  items: ['item'],
  guide: ['guide'],
  guides: ['guide'],
  walkthrough: ['guide'],
  tutorial: ['guide'],
  spreadsheet: ['spreadsheet'],
  spreadsheets: ['spreadsheet'],
  sheet: ['spreadsheet'],
  sheets: ['spreadsheet'],
  tool: ['tool', 'page'],
  tools: ['tool', 'page'],
  calculator: ['tool', 'page'],
  extension: ['extension'],
  extensions: ['extension'],
  addon: ['extension'],
  script: ['userscript'],
  scripts: ['userscript'],
  userscript: ['userscript'],
  userscripts: ['userscript'],
  location: ['location'],
  area: ['location'],
  group: ['group'],
  title: ['title'],
  rank: ['title'],
};

/**
 * Other ways hunters say the same thing. Matched at the start of a word, so a
 * short alternative like "basic" can't match inside an unrelated name.
 */
const SYNONYMS: Record<string, string[]> = {
  beginner: ['newbie', 'starter', 'starting', 'basic', 'essential', 'novice', 'intro', 'getting started', 'new player'],
  newbie: ['beginner', 'starter', 'basic', 'essential', 'novice', 'new player'],
  starter: ['beginner', 'starting', 'basic', 'essential', 'novice'],
  start: ['beginner', 'starting', 'basic', 'essential'],
  basic: ['beginner', 'essential', 'novice'],
  basics: ['beginner', 'essential', 'novice'],
  returning: ['return', 'returner', 'comeback'],
  progression: ['progress', 'upgrade', 'route'],
  calc: ['calculator', 'estimator'],
  calculator: ['estimator', 'simulator'],
  map: ['treasure map', 'mapping', 'scroll case'],
  luck: ['minluck'],
  // Community shorthand. Locations' are in src/data/location-abbreviations.json.
  sb: ['super brie'],
  gwh: ['great winter hunt'],
  // The Trap effects page lists weapon, base and charm special effects.
  tse: ['trap special effects', 'special effects'],
  rh: ['relic hunter'],
  uu: ['ultimate umbra'],
  uc: ['ultimate charm'],
  ml: ['minluck', 'minlucks'],
  cre: ['catch rate estimator'],
  lny: ['lunar new year'],
  price: ['markethunt', 'marketplace'],
  prices: ['markethunt', 'marketplace'],
  // The trap's name is the acronym spelled out.
  acronym: ['arcane capturing rod of never yielding mystery'],
  superbrie: ['super brie'],
  mhct: ['mousehunt community tools'],
};

/** Whole phrases that mean something simpler; applied before the query is split into words. */
const PHRASES: [RegExp, string][] = [
  // Someone saying they're new wants a guide, not the "Beginner's Luck" item.
  [/\b(new|newer|first time|fresh) (player|hunter)s?\b/g, 'beginner guide'],
  [/\b(getting|get|just) started\b/g, 'beginner guide'],
  // "i'm new" normalises to "i m new".
  [/\b(i m|im|i am) new\b/g, 'beginner guide'],
  [/\b(how|where) (to|do i) start\b/g, 'beginner guide'],
  [/\bcoming back\b/g, 'returning'],
  // Only strip question openings. "Catch" still matters in "catch rate estimator".
  [/^(?:where|how) (?:to |(?:do|can|should) i )?catch (?!rates?\b)(?:an? )?/, 'mouse '],
  [/^(?:where|how) (?:to |(?:do|can|should) i )?(?:find|get|obtain) (?:(?:a|an|to) )?/, ''],
  // Fort Rox as it sounds.
  [/\bfort rocks?\b/g, 'fort rox'],
];

/** Dictionary lookups that ignore inherited keys, so a query like "constructor" is just a word. */
function kindsFor(word: string): SearchKind[] | undefined {
  return Object.hasOwn(KIND_WORDS, word) ? KIND_WORDS[word] : undefined;
}

function synonymsFor(word: string): string[] {
  return [
    ...(Object.hasOwn(SYNONYMS, word) ? SYNONYMS[word] : []),
    ...(LOCATION_SHORTHAND.has(word) ? LOCATION_SHORTHAND.get(word)! : []),
  ];
}

// "i'm" normalises to "i m".
const STOPWORDS = new Set([
  'a',
  'an',
  'the',
  'for',
  'to',
  'of',
  'in',
  'on',
  'and',
  'how',
  'what',
  'where',
  'is',
  'my',
  'i',
  'im',
  'm',
  'am',
  'me',
]);

/** A query word, plus the alternatives that also satisfy it. */
interface QueryToken {
  /** The word stemmed, so "guides" finds "guide". */
  text: string;
  /** The word as typed, for plurals stemming spells differently: "curiosities" isn't in "curiosity". */
  typed: string;
  alternatives: string[];
  /** Whether a near miss counts: long words always, four-letter ones only when nothing matches as typed. */
  fuzzy: boolean;
}

function stem(token: string): string {
  if (token.length > 4 && token.endsWith('ies')) return `${token.slice(0, -3)}y`;
  if (token.length > 3 && token.endsWith('s') && !token.endsWith('ss')) return token.slice(0, -1);
  return token;
}

/** Edit distance, counting two swapped letters ("brei" for "brie") as one edit; gives up once past `max`. */
function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let before: number[] = [];
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        current[j] = Math.min(current[j], before[j - 2] + 1);
      }
      rowMin = Math.min(rowMin, current[j]);
    }
    if (rowMin > max) return max + 1;
    before = previous;
    previous = current;
  }
  return previous[b.length];
}

type Match = 'literal' | 'synonym' | 'fuzzy';

/** At this length a one-letter typo is close to too many other words ("tide" and "time"), so it's a fallback. */
const SHORT_TYPO_LENGTH = 4;

function matchToken(token: QueryToken, record: ReturnType<typeof normalizedRecord>): Match | null {
  // Short words ("sb", "vr") only count at the start of a word, or "sb" would match "crossbow".
  for (const text of token.typed === token.text ? [token.text] : [token.text, token.typed]) {
    if (record.keywords.includes(text.length <= 3 ? ` ${text}` : text)) return 'literal';
  }
  for (const alternative of token.alternatives) {
    if (record.keywords.includes(` ${alternative}`)) return 'synonym';
  }
  // Typos: only against the name, to keep noise down.
  if (token.fuzzy) {
    const max = token.text.length >= 8 ? 2 : 1;
    for (const word of record.titleWords) {
      if (word.length >= 4 && editDistance(token.text, word.slice(0, token.text.length + max), max) <= max) {
        return 'fuzzy';
      }
    }
  }
  return null;
}

/**
 * Hand-set weights, by record id, for when the scoring below lands on the wrong thing. This is the place to
 * push one record up or down without touching how everything else ranks.
 *
 * The numbers are on the same scale as the scores they're added to:
 *   - a searched word found in a record's name adds 20 to 40, and in its description 15;
 *   - the search being the start of the name adds 600, and the whole name 1,000;
 *   - asking for a kind ("… guide") adds 1,500 to records of that kind.
 * So 1,000 or so puts a record level with an exact name match, and a few dozen only breaks ties.
 *
 * Ids are `page-<path>`, `location-<id>`, `region-<id>`, `group-<id>`, `mouse-<id>`, `gameitem-<id>`,
 * `title-<id>`, and `item-<category>-<id>` for guides, tools, extensions, spreadsheets and userscripts.
 */
export const WEIGHTS: Record<string, Weighting> = {
  // "timers" is the exact name of the Timers+ userscript, which would otherwise come first; the site's own
  // timers should.
  'page-/#timers-heading': { terms: { timer: 1200 } },
  // "tse" only reaches the page through a loose synonym, and items whose initials are TSE would come first.
  'page-/trap-special-effects': { terms: { tse: 1200 } },
};

/** Just under the timers page, and just over a userscript named for the word. */
const TIMER_LOCATION_WEIGHT = 1100;

/** Everything that leans on a record: what it was made with, and what WEIGHTS says about it by id. */
function weightingFor(record: SearchRecord): Weighting | undefined {
  const byId = Object.hasOwn(WEIGHTS, record.id) ? WEIGHTS[record.id] : undefined;
  if (!byId || !record.weighting) return byId ?? record.weighting;
  return {
    always: (record.weighting.always ?? 0) + (byId.always ?? 0),
    terms: { ...record.weighting.terms, ...byId.terms },
  };
}

// A small lean towards the things people search for most when matches tie.
const KIND_PRIOR: Partial<Record<SearchKind, number>> = {
  mouse: 30,
  page: 25,
  guide: 20,
  location: 20,
  item: 10,
};

/** Enough to lift a location over a mouse whose name starts the same way ("floating", "toxic"), and no more. */
const LOCATION_NAME_BONUS = 15;

/** Short enough to be the start of many names, so a name typed without its spaces has to be longer to count. */
const COMPACT_PREFIX_LENGTH = 6;

/**
 * Every content word must match (literally, through a synonym, or within a typo
 * or two); words like "guide" or "mouse" steer towards that kind instead of
 * having to appear. Results come back best first.
 *
 * A question that finds nothing as asked ("best trap for sunken city") is searched again without the words that
 * only make it a question.
 */
export function searchRecords(records: SearchRecord[], query: string, limit = 40): SearchRecord[] {
  const found = rankRecords(records, query, limit);
  return found.length > 0 ? found : withoutFillerWords(records, query, limit);
}

/**
 * Words a question is made of rather than the thing it asks about: "cheese for zokor" asks about Zokor, and "map
 * clues glazy" about Glazy Mouse. Dropped only when the whole question finds nothing, so "best setup" and "cheese"
 * still find their pages.
 */
const FILLER_WORDS = new Set([
  ...STOPWORDS,
  'at',
  'with',
  'can',
  'do',
  'does',
  'should',
  'which',
  'best',
  'top',
  'good',
  'setup',
  'setups',
  'trap',
  'traps',
  'weapon',
  'weapons',
  'cheese',
  'cheeses',
  'bait',
  'catch',
  'catching',
  'find',
  'get',
  'hunt',
  'hunting',
  'use',
  'map',
  'maps',
  'clue',
  'clues',
]);

/** Asking for a trap at a location also offers Best setup there. "Best" alone counts, but not "best cheese". */
const SETUP_WORDS = new Set(['setup', 'setups', 'trap', 'traps', 'weapon', 'weapons']);
const CHEESE_WORDS = new Set(['cheese', 'cheeses', 'bait']);
/** Asking about a mouse or item on maps also offers Maps by clue. */
const MAP_WORDS = new Set(['map', 'maps', 'clue', 'clues']);

function withoutFillerWords(records: SearchRecord[], query: string, limit: number): SearchRecord[] {
  const words = normalizeSearchText(query).split(' ').filter(Boolean);
  const kept = words.filter((word) => !FILLER_WORDS.has(word));
  if (kept.length === 0 || kept.length === words.length) return [];
  const found = rankRecords(records, kept.join(' '), limit);
  const [first] = found;
  const tool = first && toolFor(records, first, words);
  if (!tool) return found;
  // The thing asked about first, then the tool for the question.
  return [first, tool, ...found.slice(1).filter((record) => record.href !== tool.href)].slice(0, limit);
}

function toolFor(records: SearchRecord[], found: SearchRecord, words: string[]): SearchRecord | undefined {
  const asksForSetup =
    words.some((word) => SETUP_WORDS.has(word)) ||
    (words.includes('best') && !words.some((word) => CHEESE_WORDS.has(word)));
  if (found.kind === 'location' && found.environment && asksForSetup) {
    return {
      id: `best-setup-${found.id}`,
      group: 'Pages',
      kind: 'page',
      title: `Best setup at ${found.title}`,
      subtitle: `Compare weapons and bases by expected catches in ${found.title}.`,
      href: `/best-setup?location=${found.environment}`,
      keywords: '',
    };
  }
  if ((found.kind === 'mouse' || found.kind === 'item') && words.some((word) => MAP_WORDS.has(word))) {
    return records.find((record) => record.href === '/maps-by-clue');
  }
  return undefined;
}

function rankRecords(records: SearchRecord[], query: string, limit: number): SearchRecord[] {
  let q = normalizeSearchText(query);
  if (!q) return [];
  for (const [pattern, replacement] of PHRASES) q = q.replace(pattern, replacement);

  const compactQuery = q.replaceAll(' ', '');
  const explicitPlus = query.includes('+');
  const words = q.split(' ').filter(Boolean);
  const contentWords = words.filter((word) => !STOPWORDS.has(word));
  const kindWords = contentWords.filter((word) => kindsFor(word));
  const nameWords = contentWords.filter((word) => !kindsFor(word));
  // "spreadsheets" alone is a search for that page, not a filter with nothing to filter.
  const required = (nameWords.length > 0 ? nameWords : contentWords.length > 0 ? contentWords : words).map(
    (text): QueryToken => {
      const stemmed = stem(text);
      const token = { text: stemmed, typed: text, alternatives: [...synonymsFor(text), ...synonymsFor(stemmed)] };
      if (stemmed.length > SHORT_TYPO_LENGTH) return { ...token, fuzzy: true };
      if (stemmed.length < SHORT_TYPO_LENGTH) return { ...token, fuzzy: false };
      // "relc" matches nothing, so it gets a near miss ("relic"); "tide" matches plenty, so it doesn't get "time".
      const plain = { ...token, fuzzy: false };
      return { ...token, fuzzy: !records.some((record) => matchToken(plain, normalizedRecord(record))) };
    },
  );
  const wantedKinds = new Set(nameWords.length > 0 ? kindWords.flatMap((word) => kindsFor(word) ?? []) : []);
  const nameQuery = nameWords.length > 0 ? nameWords.join(' ') : q;
  // Remove hints like "minluck" but keep words that belong to the name ("The Menace Mouse").
  const mouseName =
    (wantedKinds.has('mouse') ? words.filter((word) => !kindsFor(word)).join('') : compactQuery) + 'mouse';

  const scored: { record: SearchRecord; score: number }[] = [];

  for (const record of records) {
    const normalized = normalizedRecord(record);
    const weighting = weightingFor(record);
    let score = weighting?.always ?? 0;
    let matchesAll = true;
    for (const token of required) {
      const match = matchToken(token, normalized);
      // A weighted word counts as found even when it's nowhere in the record's own text.
      const termWeight = weighting?.terms
        ? [token.text, token.typed].find((word) => Object.hasOwn(weighting.terms!, word))
        : undefined;
      if (!match && termWeight === undefined) {
        matchesAll = false;
        break;
      }
      if (termWeight !== undefined) score += weighting!.terms![termWeight];
      // "beginner" finding the Essentials guide by its name beats finding a passing mention.
      const synonymInTitle = () =>
        token.alternatives.some((alternative) => ` ${normalized.title}`.includes(` ${alternative}`));
      if (match === 'literal') {
        if (normalized.title.startsWith(token.text)) score += 40;
        else if (normalized.titleWords.some((word) => word.startsWith(token.text))) score += 30;
        else if (normalized.title.includes(token.text)) score += 20;
        // The word itself in the description still beats a synonym there.
        else score += synonymInTitle() ? 60 : 15;
      } else if (match === 'synonym') {
        score += synonymInTitle() ? 60 : 10;
      }
    }
    // Accept omitted spaces for a complete name, without matching words across arbitrary boundaries.
    const { title, compactTitle } = normalized;
    const exactName = compactTitle === compactQuery;
    const shortMouseName = record.kind === 'mouse' && compactTitle === mouseName;
    // "bristlewoods" is the start of Bristle Woods Rift as well as the whole of Bristle Woods.
    const compactPrefix =
      words.length === 1 && compactQuery.length >= COMPACT_PREFIX_LENGTH && compactTitle.startsWith(compactQuery);
    if (!matchesAll && !exactName && !shortMouseName && !compactPrefix) continue;

    // The whole query beats the query without its kind words: "rank up" is the Rank-up calculator before
    // it's anything starting with "up".
    // Shorthand that spells out a name exactly ("cre", "rh") is as good as typing the name. Shorthand for more than
    // one name ("fr") puts them in the order it lists them.
    const shorthandFor = required.map((token) => token.alternatives.indexOf(title)).find((index) => index >= 0);
    if (exactName) score += 1000;
    else if (shorthandFor !== undefined) score += 1000 - shorthandFor;
    else if (title === nameQuery) score += 950;
    else if (shortMouseName || title.startsWith(q) || title.startsWith(nameQuery) || compactPrefix) {
      score += shortMouseName || title.startsWith(q) ? 600 : 550;
      if (record.kind === 'location') score += LOCATION_NAME_BONUS;
      // Break a tie with a longer stem ("Lycan" before "Lycanoid") without overtaking locations.
      if (shortMouseName) score += 1;
    } else if (title.includes(nameQuery)) score += 300;

    // The plus distinguishes DLU+ Gift Box from DLU Gift Box, and Timers+ from the site's own timers.
    if (explicitPlus && exactName && record.title.includes('+')) score += 600;

    // Asking for a kind ("… guide") outranks a name that merely starts the same way.
    // A literal name like "Mouse Scale" or "Indigenous Mice" already includes the requested word.
    if (wantedKinds.size && (exactName || wantedKinds.has(record.kind))) score += 1500;
    score += KIND_PRIOR[record.kind] ?? 0;

    scored.push({ record, score });
  }

  scored.sort((a, b) => b.score - a.score || a.record.title.length - b.record.title.length);
  if (scored.length <= limit) return scored.map((entry) => entry.record);

  // Reserve two slots per group in relevance order so even a three-link suggestion list keeps the best hit.
  const selected = new Set<SearchRecord>();
  const reserved = new Map<SearchGroup, number>();
  for (const { record } of scored) {
    if (selected.size >= limit) break;
    const count = reserved.get(record.group) ?? 0;
    if (count >= 2) continue;
    selected.add(record);
    reserved.set(record.group, count + 1);
  }
  for (const entry of scored) {
    if (selected.size >= limit) break;
    selected.add(entry.record);
  }

  return scored.filter((entry) => selected.has(entry.record)).map((entry) => entry.record);
}
