/** Userscript tags are short ids ("seh", "ui"); these are the names hunters know them by. */
const TAG_NAMES: Record<string, string> = {
  ui: 'Interface',
  location: 'Locations',
  stats: 'Stats',
  event: 'Events',
  calculator: 'Calculators',
  seh: 'Spring Egg Hunt',
  gwh: 'Great Winter Hunt',
  maps: 'Maps',
  hunting: 'Hunting',
  items: 'Items',
  marketplace: 'Marketplace',
  wisdom: 'Wisdom',
  travel: 'Travel',
  halloween: 'Halloween',
  journal: 'Journal',
  fun: 'Just for fun',
};

/** One line on what a tag's scripts do, shown at the top of its page. */
const TAG_DESCRIPTIONS: Record<string, string> = {
  ui: 'Scripts that change how the game’s pages look or behave: extra buttons, cleaner layouts, and shortcuts.',
  location: 'Scripts built for one area, like HUD add-ons and calculators. Each location page lists its own.',
  stats: 'Scripts that track and show numbers about your hunting: catches, wisdom, and progress.',
  event: 'Helpers for seasonal events, useful only while the event is running.',
  calculator: 'Scripts that work something out for you, like a floor estimate or the best next move.',
  seh: 'Helpers for the Spring Egg Hunt.',
  gwh: 'Helpers for the Great Winter Hunt.',
  maps: 'Scripts for treasure maps: highlighting mice, sorting by location, and sharing.',
  hunting: 'Scripts that help with the hunt itself, like catch rates at your current setup.',
  items: 'Scripts about items: prices, details, and where they come from.',
  marketplace: 'Scripts for buying and selling on the Marketplace.',
  wisdom: 'Scripts for tracking wisdom and how far you are from your next rank.',
  travel: 'Scripts that make getting around or preparing for an area easier.',
  halloween: 'Helpers for the Halloween event.',
  journal: 'Scripts that change your hunter journal.',
  fun: 'Scripts that change how things look, just for fun.',
};

export function userscriptTagDescription(tag: string): string | undefined {
  return TAG_DESCRIPTIONS[tag];
}

export function userscriptTagName(tag: string): string {
  return TAG_NAMES[tag] ?? tag.charAt(0).toUpperCase() + tag.slice(1);
}

/** Every tag with how many scripts carry it, most used first. */
export function userscriptTagCounts(scripts: { tags?: string[] }[]): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const script of scripts) {
    for (const tag of new Set(script.tags ?? [])) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || userscriptTagName(a.tag).localeCompare(userscriptTagName(b.tag)));
}
