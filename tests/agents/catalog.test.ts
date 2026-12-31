import { test, expect } from 'bun:test';
import sitemap from '@/app/sitemap';
import { catalogPages } from '@/lib/agents/catalog';
import { getConvertibleContents } from '@/lib/game-data';
import { formatChance, formatQuantity } from '@/lib/reward-values';
import { render } from '@/lib/agents/documents';
import { ATTRACTED_LIMIT as DOC_ATTRACTED_LIMIT } from '@/lib/agents/catalog';
import { ATTRACTED_LIMIT } from '@/app/items/[slug]/attracted-mice';
import locationAbbreviations from '@/data/location-abbreviations.json';
test('catalog coverage matches public routes and preserves rate units', () => {
  const pages = catalogPages();
  const paths = new Set(pages.map((p) => p.path));
  const publicPaths = sitemap().map((p) => new URL(p.url).pathname);
  expect([...paths].filter((p) => !publicPaths.includes(p))).toEqual([]);
  expect(
    publicPaths.filter(
      (p) => /^\/(mice|items|locations|regions|groups|userscripts|reference)(\/|$)/.test(p) && !paths.has(p),
    ),
  ).toEqual([]);
  const about = pages.find((p) => p.path === '/about')!.body;
  expect(about).toContain('Clearing site data removes them.');
  expect(about).toContain('Calculator links can include your setup and inputs.');
  const glossary = pages.find((p) => p.path === '/reference/glossary')!.body;
  for (const term of ['FTA: Failure to attract', 'FTC: Failure to catch', 'Minluck: Minimum luck'])
    expect(glossary).toContain(term);
  for (const aliases of Object.values(locationAbbreviations)) expect(glossary).toContain(aliases[0]);
  expect(glossary).toContain("KG: [King's Gauntlet](/locations/kings-gauntlet)");
  expect(glossary).toContain('VR, VRift: [Valour Rift](/locations/valour-rift). The rift with the Tower of Valour.');
  expect(glossary).toContain('FF: [Folklore Forest](/regions/folklore-forest)');
  const doc = (slug: string) => pages.find((p) => p.path === '/items/' + slug)!.body;
  const bland = doc('bland-queso-cheese');
  expect(bland).toMatch(/How to obtain[\s\S]*Queso River[\s\S]*Each catch pumps Bland Queso[\s\S]*Hunter’s Hammer/);
  const gift = doc('2011-bday-gift-convertible');
  const contents = getConvertibleContents(503);
  expect(contents.length).toBeGreaterThan(0);
  for (const row of contents) {
    const lines = gift.split('\n').filter((line) => line.startsWith('- [' + row.name + ']'));
    expect(lines).toHaveLength(1);
    const quantity = row.min === row.max ? String(row.min) : row.min + '–' + row.max;
    expect(lines[0]).toEndWith(
      (row.max ? quantity : 'quantity unknown') + ', ' + (Number(row.chance) ? row.chance + '%' : 'chance unknown'),
    );
  }
  expect(doc('cheddar-cheese')).toContain(
    '[Meadow](https://mouse.rip/catch-rate-estimator?location=meadow&cheese=cheddar_cheese',
  );
  expect(doc('seasoned-gouda-cheese')).toContain(
    'Hunters attracted mice on 33 of 52 hunts without a charm (S.S. Huntington IV, 2017)',
  );
  expect(doc('seasoned-gouda-cheese')).toMatch(/\[Pirate Mouse\]\(\/mice\/pirate\): \d+ attractions/);
  const mouse = pages.find((p) => p.path === '/mice/acolyte')!;
  expect(mouse.meta?.snapshot_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(mouse.meta?.data_source).toBe('https://api.mouse.rip/docs');
  expect(mouse.body).toContain('https://tsitu.github.io/MH-Tools/');
  expect(mouse.body).toContain('https://mhct.win/');
  expect(mouse.body).toContain('Forgotten');
  expect(mouse.body).toMatch(/\d+(\.\d+)?% of attractions/);
  expect(mouse.body).not.toContain('0% effectiveness, 0 luck');
  expect(render({ path: '/', title: 'Home', body: '[Old basket](/items/excluded)' }, paths)).toEndWith('Old basket\n');
});

test('item rows carry no markup and name titles the way the item pages do', () => {
  const pages = catalogPages();
  expect(pages.filter((p) => /<br/i.test(p.body)).map((p) => p.path)).toEqual([]);
  const sb = pages.find((p) => p.path === '/items/super-brie-cheese')!.body;
  expect(sb).toMatch(
    /Check the Marketplace[\s\S]*Epic Cheese Potion[\s\S]*past and seasonal listings[\s\S]*Paid store listing/,
  );
  expect(pages.find((p) => p.path === '/items/airship-hull-cloud-stat-item')!.body).toContain(
    'Original source unknown. Check the Marketplace',
  );
  const essence = pages.find((p) => p.path === '/items/magic-essence-craft-item')!.body;
  expect(essence).toContain("1 × Brewer's Boon Potion, 3 × Magic Essence → 6 × Magic Essence (Novice and up)");
  expect(sb).toContain('Paid store listing: 1,200 SUPER|brie+ Plus 600 Mobile Charms! × 1200');
});

test('missing quantities and odds stay distinct from observed rewards', () => {
  expect(formatQuantity(0, 0)).toBe('');
  expect(formatChance('0.00')).toBe('');
  expect(formatQuantity(3, 4)).toBe('3–4');
  expect(formatChance('40.00')).toBe('40.00%');
});

const sectionOf = (doc: string, heading: string) => {
  const start = doc.indexOf('## ' + heading + '\n');
  expect(start).toBeGreaterThanOrEqual(0);
  const end = doc.indexOf('\n## ', start + 3);
  return doc.slice(start, end < 0 ? undefined : end);
};

test('documents carry the sections their HTML pages show', () => {
  const pages = catalogPages();
  const body = (path: string) => pages.find((p) => p.path === path)!.body;

  const mechanics = body('/reference/mechanics');
  expect(mechanics).toContain('Catch rate = (E × P + 2 × ⌊min(E, 1.4) × L⌋²) ÷ (E × P + M)');
  for (const heading of ['## What happens on a hunt?', '## Cheese and attraction', '## Freshness', '## Minluck'])
    expect(mechanics).toContain(heading);

  const titles = body('/titles');
  expect(titles).toContain('## Baron/Baroness');
  expect(titles).toContain('7,102,349 wisdom.');
  expect(titles).toContain('[Fort Rox](/locations/fort-rox)');
  expect(titles).toContain('Combine 10 items while crafting');

  const traps = body('/reference/trap-progression');
  expect(traps).toContain(
    '| Weapon or base | Power type | Power | Luck | Power bonus | Requirement | Where to get it |',
  );
  expect(traps).toMatch(/^## Novice$/m);

  const fortRox = body('/locations/fort-rox');
  for (const heading of [
    '## Getting here',
    '## Plan your hunt',
    '## Loot found here',
    '## Local guides and tools',
    '## Shop',
    '## Trap effects',
    '## More references',
  ])
    expect(fortRox).toContain(heading);
  expect(fortRox).toContain('[Fort Rox guide](/guides/fort-rox)');
  expect(fortRox).toContain('[Fort Rox calculator](/fort-rox-calculator)');
  expect(fortRox).toContain('Baron/Baroness or higher');
  expect(sectionOf(fortRox, 'Getting here')).toContain('https://guide.mouse.rip/guide/baron-baroness#fort-rox');
  expect(body('/locations/meadow')).not.toContain('## Local guides and tools');

  const gauntlet = body('/groups/gauntlet');
  expect(gauntlet).toMatch(/^### Tier 1: Puppet \(\d+\)$/m);
  expect(gauntlet).toContain('## Where to hunt');
  expect(body('/mice')).toMatch(/\[Gauntlet Gladiators\]\(\/groups\/gauntlet\): \d+ mice/);

  expect(body('/mice/rift-acolyte')).toContain('Drain the Absolute Acolyte’s sand first.');
  expect(body('/mice/library-boss')).toContain('Zurreal’s Folly');
  expect(body('/mice/desert-boss')).toContain('12 Theurgy Wardens');
  const acolyte = body('/mice/acolyte');
  expect(acolyte).toContain('[The Forgotten Mice](/groups/forgotten)');
  expect(acolyte).toMatch(/36,309 gold \(#\d+ of [\d,]+\)/);
  expect(acolyte).toContain('## More from The Forgotten Mice');
  expect(acolyte).toContain('[MHWiki](https://mhwiki.hitgrab.com/wiki/index.php/Acolyte_Mouse)');

  const sentinel = body('/items/sentinel-weapon');
  expect(sentinel).toContain('requires Baron/Baroness rank');
  expect(sentinel).toMatch(/#\d+ by power/);

  const docs = pages.map((p) => p.body).join('\n');
  expect(docs).not.toMatch(/Requires [a-z]+_[a-z_]+/);
  expect(docs).not.toMatch(/(?<![\d.,])1 (hunts|catches|mice)\b/);
  expect(docs).not.toMatch(/(?<![\d.,#/=-])\d{4,} (hunts|gold|catches|points|wisdom)\b/);
});

test('item and mouse documents carry the sections the newer HTML pages added', () => {
  const pages = catalogPages();
  const body = (path: string) => pages.find((p) => p.path === path)!.body;
  // The Markdown can't load the HTML table's module, so the two caps are checked here.
  expect(DOC_ATTRACTED_LIMIT).toBe(ATTRACTED_LIMIT);
  const cheddar = body('/items/cheddar-cheese');
  const attracted = sectionOf(cheddar, 'Mice it attracts');
  expect(attracted.split('\n').filter((line) => line.startsWith('- ['))).toHaveLength(ATTRACTED_LIMIT);
  expect(cheddar).toMatch(new RegExp('Showing the top ' + ATTRACTED_LIMIT + ' of \\d+ mice\\.'));
  // Estimator links go to the HTML tool, which reads the query string.
  expect(attracted).toContain('[check your catch rate](https://mouse.rip/catch-rate-estimator?');
  expect(sectionOf(body('/items/cherry-trinket'), 'Mice it attracts')).toContain('without the charm: ');

  const amplifier = sectionOf(body('/items/amplifier-trinket'), 'Trap effects');
  expect(amplifier).toContain('| [Seasonal Garden](/locations/seasonal-garden) |');
  expect(amplifier).toContain('[Compare effects across locations](/trap-special-effects)');

  const ambush = body('/items/ambush-weapon');
  expect(ambush).toContain('Unlocks after you catch a mouse with [Ambush Trap](/items/ambush-weapon) armed.');
  expect(sectionOf(ambush, 'Uses')).toContain(
    'Unlocks a recipe: [Ninja Ambush Trap](https://mouse.rip/reference/crafting?item=ninja_ambush_weapon).',
  );

  const sentinel = body('/items/sentinel-weapon');
  expect(sentinel).toContain('[Physical](/reference/power-types/physical), 6,800 power');
  expect(sentinel).toContain('https://mouse.rip/catch-rate-estimator?weapon=sentinel_weapon');
  expect(sentinel).not.toContain('[Compare setups](/best-setup)');
  expect(sentinel).toContain('[Physical trap progression](https://mouse.rip/guides/trap-progression#physical)');
  // A weapon the guide already names is listed under "Mentioned in guides" instead.
  const ancientBox = body('/items/ancient-box-trap-weapon');
  expect(ancientBox).not.toContain('[Forgotten trap progression]');
  expect(sectionOf(ancientBox, 'Mentioned in guides')).toContain(
    '[Trap and base progression guide](/guides/trap-progression) ([Forgotten](https://mouse.rip/guides/trap-progression#forgotten))',
  );

  expect(body('/items/acronym-parts-crafting-item')).toContain(
    'Hunter’s Hammer: smash [Arcane Capturing Rod Of Never Yielding Mystery](/items/acronym-weapon). You get 1 × A.C.R.O.N.Y.M. Parts.',
  );

  expect(body('/mice/rift-acolyte')).toContain('Drain the Absolute Acolyte’s sand first.');
  expect(body('/mice/library-boss')).toContain('Zurreal’s Folly');
  expect(body('/mice/desert-boss')).toContain('12 Theurgy Wardens');
  const acolyte = body('/mice/acolyte');
  expect(acolyte).toMatch(/18,000 power \(#\d+ of [\d,]+\)\./);
  expect(acolyte).toContain('[Best setup for this mouse](https://mouse.rip/best-setup?location=acolyte_realm');
  expect(acolyte).toContain('[Plan a map with this mouse](https://mouse.rip/map-planner?mice=acolyte)');
  expect(sectionOf(acolyte, 'Catching it unlocks')).toContain(
    '[Dragonbane Charm](/items/dragonbane-trinket): Catch it 5 times',
  );
  expect(sectionOf(acolyte, 'Adventure')).toContain(
    'Part of the adventure [Capture the Acolyte Mouse](/items/catch-acolyte-adv)',
  );

  const cloudbeard = body('/mice/admiral-cloudbeard');
  expect(cloudbeard).toContain(
    'Tools for Floating Islands: [Floating Islands calculator](/floating-islands-calculator).',
  );
  for (const line of sectionOf(cloudbeard, 'Where to find it')
    .split('\n')
    .filter((l) => l.startsWith('- ')))
    expect(line).toContain(', [catch rate](https://mouse.rip/catch-rate-estimator?');
  expect(sectionOf(body('/mice/aquos'), 'Mentioned in guides')).toContain(
    "[King's Gauntlet guide](/guides/kings-gauntlet) (",
  );

  // Location pages list the guides that link to them, less the ones already under "Local guides and tools".
  const bazaar = sectionOf(body('/locations/bazaar'), 'Mentioned in guides');
  expect(bazaar).toContain("[King's Gauntlet guide](/guides/kings-gauntlet)");
  const bristle = body('/locations/bristle-woods-rift');
  expect(sectionOf(bristle, 'Local guides and tools')).toContain('(/guides/bristle-woods-rift)');
  expect(sectionOf(bristle, 'Mentioned in guides')).not.toContain('(/guides/bristle-woods-rift)');
});

test('documents carry the map groups, mastery, past maps, and past sources the HTML pages show', () => {
  const pages = catalogPages();
  const body = (path: string) => pages.find((p) => p.path === path)!.body;
  expect(body('/mice/m400')).toContain('## Where an M400 assignment can send you');
  expect(body('/mice/elf')).toContain('## About its past maps');
  expect(body('/mice/leprechaun')).toContain('Source: [MHWiki]');
  expect(body('/locations/crystal-library')).toContain('## Mice the research assignments ask for');
  expect(pages.some((p) => p.path.startsWith('/locations/') && p.body.includes('## Map groups'))).toBe(true);
  expect(body('/items/halloween-treasure-chest-convertible')).toContain('## Maps that award it');
  expect(body('/items/halloween-treasure-chest-convertible')).not.toContain('No source recorded');
  expect(body('/reference/power-types/arcane')).toContain('## King’s Crowns mastery');
  expect(body('/items/library-research-assignment-convertible')).toContain('/locations/crystal-library#research-tasks');
  expect(body('/items/library-m400-assignment-convertible')).toContain('/mice/m400#m400-locations');
  const halloween = body('/events/halloween');
  expect(halloween).toContain('## Limited edition items by year');
  expect(halloween).toContain('### 2012');
  expect(halloween).toContain('[Terrifying Spider Trap](/items/terrifying-spider-weapon)');
  expect(body('/items/terrifying-spider-weapon')).toContain(
    '[More Halloween items by year](/events/halloween#past-items)',
  );
});
