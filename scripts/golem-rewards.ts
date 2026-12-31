/**
 * Builds src/data/golem-rewards.json for the Golem planner from MHWiki's Great Winter Hunt page (golem levels, the
 * per-location reward table, and the reward track) and the rarity labels in hymccord's mhwiki-tools golem loot CSV,
 * the in-game loot preview that MHWiki's table was generated from.
 *
 *   bun scripts/golem-rewards.ts                       fetch both sources
 *   bun scripts/golem-rewards.ts --wikitext page.txt   use a saved copy of the wiki page's wikitext
 *
 * Run it again when MHWiki publishes the next year's page, after changing EVENT_PAGE.
 */
import fs from 'node:fs';
import path from 'node:path';

import environments from '../src/data/generated/environments.json' with { type: 'json' };
import gameItems from '../src/data/generated/game-items.json' with { type: 'json' };
import siteLocations from '../src/data/locations.json' with { type: 'json' };

const EVENT_PAGE = 'Great Winter Hunt 2026';
const WIKI = 'https://mhwiki.hitgrab.com/wiki';
const RARITY_CSV = 'https://raw.githubusercontent.com/hymccord/mhwiki-tools/main/scripts/GWHGolemRewardsTable.cs';
const OUT = path.join(import.meta.dir, '../src/data/golem-rewards.json');
const USER_AGENT = 'Mozilla/5.0 (compatible; mouse.rip data script)';

interface Reward {
  type: string;
  name: string;
  quantity: number;
  rarity?: string;
}

const pageUrl = (title: string) => `${WIKI}/index.php/${title.replaceAll(' ', '_')}`;

async function fetchText(url: string): Promise<string> {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, { headers: { 'user-agent': USER_AGENT } });
    if (response.ok) return response.text();
    // MHWiki often answers 520 or 522 under load; a retry a few seconds later usually works.
    if (attempt >= 6) throw new Error(`${url}: ${response.status}`);
    await Bun.sleep(3000);
  }
}

async function wikitext(title: string): Promise<string> {
  const flag = process.argv.indexOf('--wikitext');
  if (flag !== -1) return fs.readFileSync(process.argv[flag + 1], 'utf8');
  const url = `${WIKI}/api.php?action=parse&format=json&prop=wikitext&redirects=1&page=${encodeURIComponent(title)}`;
  const json = JSON.parse(await fetchText(url));
  return json.parse.wikitext['*'];
}

const itemsByName = new Map<string, { type: string; name: string }>();
for (const item of gameItems as { type: string; name: string }[]) {
  itemsByName.set(item.name.toLowerCase(), item);
}
// MHWiki links some items by a shorter or older name than the game uses.
const ITEM_NAME_ALIASES: Record<string, string> = {
  'pecan pecorino cheese': 'Pecan Pecorino Cheese',
};

const unmatched = new Set<string>();

function item(name: string): { type: string; name: string } {
  const clean = name.replaceAll('{{SB}}', 'SUPER|brie+').trim();
  const found =
    itemsByName.get(clean.toLowerCase()) ??
    itemsByName.get((ITEM_NAME_ALIASES[clean.toLowerCase()] ?? '').toLowerCase()) ??
    itemsByName.get(`${clean} cheese`.toLowerCase());
  if (found) return { type: found.type, name: found.name };
  unmatched.add(clean);
  return { type: '', name: clean };
}

/** "20 [[Brie Cheese]]<br>1,250 [[Gold]]" → rewards. */
function rewards(cell: string): Reward[] {
  return cell
    .split('<br>')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const match = /^([\d,]+)\s+(.*)$/.exec(part);
      if (!match) throw new Error(`Can't read reward "${part}"`);
      const name = match[2].replace(/\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g, '$1');
      return { ...item(name), quantity: Number(match[1].replaceAll(',', '')) };
    });
}

function section(text: string, start: string, end: string): string {
  const from = text.indexOf(start);
  const to = text.indexOf(end, from + start.length);
  if (from === -1 || to === -1) throw new Error(`Missing section ${start}`);
  return text.slice(from, to);
}

/** The cells of a wiki table, one array per row. */
function tableRows(table: string): string[][] {
  return table
    .split(/^\|-.*$/m)
    .slice(1)
    .map((row) =>
      row
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.startsWith('|') && !line.startsWith('|}'))
        .map((line) => line.slice(1).trim()),
    )
    .filter((cells) => cells.length > 0);
}

function parseLevels(text: string) {
  const rows = tableRows(section(text, '==== Golem Level ====', '==== Golem Rewards ===='));
  return rows
    .filter((cells) => /^\d+$/.test(cells[0]))
    .map(([level, cost, hailstone, shards, bonus = '']) => ({
      level: Number(level),
      cost: cost === 'N/A' ? 0 : Number(cost.replaceAll(',', '')),
      hailstone: Number(hailstone),
      shards: Number(shards),
      bonus: bonus ? rewards(bonus) : [],
    }));
}

function parseRewardTrack(text: string) {
  const rows = tableRows(section(text, '=== Reward Track ===', '<div id="Note">'));
  return rows.map(([milestone, golems, , reward]) => ({
    milestone: Number(milestone),
    golems: Number(golems),
    rewards: rewards(reward),
  }));
}

const environmentsByName = new Map(
  (environments as { id: string; name: string }[]).map((environment) => [environment.name, environment.id]),
);
// The site's location routes, by name: environment ids don't always match them (queso_plains is prickly-plains).
const routesByName = new Map(
  siteLocations.flatMap((region) => region.locations).map((location) => [location.name, location.id]),
);

function parseLocations(text: string, rarities: Map<string, string>) {
  const table = section(text, '==== Golem Rewards ====', '=== Reward Track ===');
  const locations: {
    id: string;
    slug: string;
    name: string;
    region: string;
    area: Reward[];
    hat: Reward[];
    scarf: Reward[];
  }[] = [];
  let region = '';
  for (const line of table.split('\n')) {
    if (line.startsWith('|-')) continue;
    const match = /^\s*\|\s*(?:rowspan="\d+"\s*)?<!--([\w ]+)-->\s*\|\s*(.*)$/.exec(line);
    if (!match) continue;
    const [, key, value] = match;
    if (key === 'Region') region = value.replaceAll("'", '').trim();
    else if (key === 'Location') {
      const name = value.trim();
      const id = environmentsByName.get(name);
      const slug = routesByName.get(name);
      if (!id || !slug) unmatched.add(`location: ${name}`);
      locations.push({ id: id ?? '', slug: slug ?? '', name, region, area: [], hat: [], scarf: [] });
    } else {
      const current = locations.at(-1)!;
      const slot = key === 'Area Loot' ? 'area' : key === 'Magical Hat Rewards' ? 'hat' : 'scarf';
      current[slot] = rewards(value).map((reward) => {
        const rarity = rarities.get(`${current.name}|${slot}|${reward.name}|${reward.quantity}`);
        return rarity ? { ...reward, rarity } : reward;
      });
    }
  }
  return locations;
}

/** Rarity labels by "location|slot|item|quantity", from the loot preview CSV in the wiki table's generator. */
async function rarityLabels(): Promise<Map<string, string>> {
  const source = await fetchText(RARITY_CSV);
  const csv = /LootPreview = """\n([\s\S]*?)\n""";/.exec(source)?.[1];
  if (!csv) throw new Error('No loot preview in the generator script');
  const slots: Record<string, string> = { 'Area Loot': 'area', 'Magical Hat': 'hat', 'Magical Scarf': 'scarf' };
  const labels = new Map<string, string>();
  for (const line of csv.split('\n').slice(1)) {
    const cells = line.match(/("[^"]*"|[^,]+)/g)?.map((cell) => cell.replaceAll('"', '').trim());
    if (!cells || cells.length < 5) continue;
    const [location, category, name, rarity, quantity] = cells;
    const itemName = item(name.replaceAll('[[SUPER|brie+]]', 'SUPER|brie+')).name;
    labels.set(`${location}|${slots[category]}|${itemName}|${quantity.replaceAll(',', '')}`, rarity);
  }
  return labels;
}

const text = await wikitext(EVENT_PAGE);
const rarities = await rarityLabels();
const levels = parseLevels(text);
const rewardTrack = parseRewardTrack(text);
const locations = parseLocations(text, rarities);

const data = {
  event: EVENT_PAGE,
  sources: {
    rewards: `${pageUrl(EVENT_PAGE)}#Golem_Rewards`,
    levels: `${pageUrl(EVENT_PAGE)}#Golem_Level`,
    rewardTrack: `${pageUrl(EVENT_PAGE)}#Reward_Track`,
    rarity: 'https://github.com/hymccord/mhwiki-tools/blob/main/scripts/GWHGolemRewardsTable.cs',
  },
  levels,
  rewardTrack,
  locations,
};

fs.writeFileSync(OUT, `${JSON.stringify(data, null, 2)}\n`);
const rated = locations.flatMap((l) => [...l.area, ...l.hat, ...l.scarf]);
console.log(
  `${levels.length} levels, ${rewardTrack.length} milestones, ${locations.length} locations, ` +
    `${rated.filter((r) => r.rarity).length} of ${rated.length} rewards with a rarity label`,
);
if (unmatched.size) console.log('Not matched to game data:', [...unmatched].join('; '));
