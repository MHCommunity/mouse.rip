/**
 * Formats a number with commas as thousands separators.
 *
 * Pinned to en-US to match formatGold/formatSb and the game itself, so counts
 * don't switch separators based on the visitor's locale.
 *
 * @param {number} num The number to format
 *
 * @return {string} The formatted number as a string
 */
export function formatNumber(num: number): string {
  return num?.toLocaleString('en-US') || '0';
}

/** A count with its noun: "1 mouse", "1,311 mice". The plural defaults to the noun plus "s". */
export function formatCount(count: number, singular: string, plural = `${singular}s`): string {
  return `${formatNumber(count)} ${count === 1 ? singular : plural}`;
}

/** "19.7K": for sample sizes squeezed under a rate in a phone-width table cell. */
export function formatCompactNumber(num: number): string {
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(num ?? 0);
}

/** Cut text to at most `max` characters at the last whole word, with an ellipsis when anything was cut. */
export function truncateAtWord(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > 0 ? lastSpace : cut.length).replace(/[\s,;:.]+$/, '')}…`;
}

/** One tier of a trap set's bonus: what a hunter gets with this many pieces armed. */
export interface ItemSetBonus {
  pieces: number;
  effects: string[];
}

/** A trap set as the game describes it at the end of each piece's description. */
export interface ItemSet {
  name: string;
  /** The pieces, as the game lists them: "Rift Base, Weapon, and Charm". */
  required?: string;
  bonuses: ItemSetBonus[];
}

const stripTags = (html: string) =>
  html
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
const SET_START = /<div class=['"]item_set['"][^>]*>/;

/**
 * Split a trap set block off an item's description. The game appends one to every piece of a set, as markup with no
 * spaces between its parts. Other `item_set` blocks (which mice consume a charm, what a kit makes) have no bonus
 * tiers and stay in the description.
 */
export function parseItemSet(description: string): { description: string; set: ItemSet | null } {
  const start = description?.search(SET_START) ?? -1;
  if (start < 0) return { description, set: null };
  const block = description.slice(start);
  const tiers = block.split(/<div class=['"]set_bonus_level['"][^>]*>/);
  if (tiers.length < 2) return { description, set: null };

  const name = stripTags(/class=['"]set_name['"][^>]*>([\s\S]*?)<\/div>/.exec(tiers[0])?.[1] ?? '');
  const required = stripTags(/<b>\s*Required:?\s*<\/b>([\s\S]*)$/.exec(tiers[0])?.[1] ?? '');
  const bonuses = tiers.slice(1).flatMap((tier) => {
    const pieces = Number(/\((\d+) pieces?\)/i.exec(tier)?.[1]);
    const effects = [...tier.matchAll(/<li[^>]*>([\s\S]*?)(?=<\/li>|<li|<\/ul>)/g)]
      .map((match) => stripTags(match[1]))
      .filter(Boolean);
    return pieces && effects.length ? [{ pieces, effects }] : [];
  });
  if (!name || !bonuses.length) return { description, set: null };

  // Anything the game put after the set block, past its closing </ul></div>.
  const after = /<\/ul>\s*<\/div>([\s\S]*)$/.exec(block)?.[1] ?? '';
  return {
    description: description.slice(0, start) + after,
    set: { name, ...(required ? { required } : {}), bonuses },
  };
}

/** "Riftwalker Set. Required: Rift Base, Weapon, and Charm. Set bonus (2 pieces): +20% Power Bonus." */
export function itemSetText(set: ItemSet): string {
  const sentence = (text: string) => (/[.!?]$/.test(text) ? text : text + '.');
  const list = new Intl.ListFormat('en');
  return [
    sentence(set.name),
    set.required && sentence('Required: ' + set.required),
    ...set.bonuses.map(({ pieces, effects }) => sentence(`Set bonus (${pieces} pieces): ${list.format(effects)}`)),
  ]
    .filter(Boolean)
    .join(' ');
}

/** Tags the game renders as a new line, so the text on either side mustn't run together when they're stripped. */
const BLOCK_TAG = /<\/?(?:br|div|p|ul|ol|li|h[1-6])\b[^>]*>/gi;

/**
 * Cleans and formats a description by removing HTML tags and normalizing whitespace.
 *
 * @param {string} description The description to clean
 * @return {string} The cleaned description
 */
export function cleanDescription(description: string): string {
  if (!description) return '';
  const { description: text, set } = parseItemSet(description);
  return (
    (set ? text.trimEnd() + '\n' + itemSetText(set) : text)
      .replace(BLOCK_TAG, '\uE000')
      .replace(/<[^>]*>/g, '')
      // A line break only where a block tag was the sole thing between two words; the game's own newlines stay.
      .replace(
        /([^\s\uE000]?)\uE000+(?=([^\s\uE000]?))/g,
        (_, before: string, after: string) => before + (before && after ? '\n' : ''),
      )
      // The game bakes a live countdown into some descriptions ("Current season:
      // Winter / Changing to Spring… in 1 day 18 hours"). Captured at data-refresh
      // time it's wrong by the time anyone reads it, and the page shows a live timer.
      .replace(/\s*Current season:[\s\S]*$/, '')
      .trim()
  );
}

/**
 * Converts a snake_case identifier (item classification, environment name)
 * into a Title Case label, e.g. 'torn_pages' → 'Torn Pages'.
 *
 * @param {string} value The snake_case value to convert
 * @return {string} The Title Case label
 */
export function titleCase(value: string): string {
  return value
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Formats a gold amount (e.g. a Markethunt price or volume) as a whole number
 * with thousands separators.
 *
 * @param {number} value The gold amount
 * @return {string} The formatted amount
 */
export function formatGold(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

/**
 * Formats a SUPER|brie+ price: whole SB above 100, two decimals below.
 *
 * @param {number} value The SB price
 * @return {string} The formatted price
 */
export function formatSb(value: number): string {
  return value >= 100 ? Math.round(value).toLocaleString('en-US') : value.toFixed(2);
}

/**
 * Whether a URL is a relative path within this Next app, and therefore safe to
 * navigate to with the client router (and to apply view transitions to).
 *
 * @param {string} url The URL to check
 * @return {boolean} True for paths like `/guides/foo`
 */
export function isInternalPath(url: string): boolean {
  // "//example.com" starts with a slash too, but it's another site.
  return typeof url === 'string' && url.startsWith('/') && !url.startsWith('//');
}

/**
 * Whether a URL points to one of our own pages: a relative path or mouse.rip itself.
 *
 * Sibling services on subdomains (api.mouse.rip) are
 * separate sites, so they count as outbound. Used to attribute and style links to
 * mouse.rip differently from outbound links.
 *
 * @param {string} url The URL to check
 * @return {boolean} True for mouse.rip pages
 */
export function isOurUrl(url: string): boolean {
  if (!url) return false;
  if (isInternalPath(url)) return true;
  try {
    const { hostname } = new URL(url);
    return hostname === 'mouse.rip' || hostname === 'www.mouse.rip';
  } catch {
    return false;
  }
}
