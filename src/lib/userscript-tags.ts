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
  ui: 'Add shortcuts for travel, gifts, and trading.',
  location: 'Find calculators and display changes for a specific area. Its location page lists them too.',
  stats: 'Track your catches, crowns, and wisdom.',
  event: 'Get help with seasonal puzzles or count your event loot.',
  calculator: 'Compare islands, track Warpath waves, or simulate a Valour Rift run.',
  seh: 'Get help with Eggsweeper and count the loot in your hunting log.',
  gwh: 'Get help with Snowball Showdown boards.',
  maps: 'Color-code mice by group or return tradable rewards from a chest.',
  hunting: 'Check minlucks and catch rates from Camp.',
  items: 'See price charts for items on the Marketplace.',
  marketplace: 'Check price history before buying or selling.',
  wisdom: 'Track your wisdom and estimate when you’ll rank up.',
  travel: 'Jump between hunting locations in the Living Garden.',
  halloween: 'Brew Evil Extract instantly.',
  journal: 'Blur names in journal entries before sharing a screenshot.',
  fun: 'Give your trap the look of another trap or skin you own.',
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

/** The tags that get a page: those on two or more scripts. A page for a tag on one script repeats that script's page. */
export function userscriptTagPages(scripts: { tags?: string[] }[]): { tag: string; count: number }[] {
  return userscriptTagCounts(scripts).filter(({ count }) => count > 1);
}
