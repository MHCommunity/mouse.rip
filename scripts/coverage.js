// Rebuild from the checked-in snapshot. No API calls or deployment credentials.
import fs from 'node:fs';
import path from 'node:path';
import { historicalSources, openingEffects, packIndex, pastMapSource, recipeNotes } from '../src/lib/item-records';
import { adventure, titleAchievement } from '../src/lib/adventures';
import { archiveSightings, pastSources } from '../src/lib/past-sources';
import { researchEnvelopes, researchQuests } from '../src/lib/research-assignments';
import { springEggs } from '../src/lib/spring-eggs';

const dir = path.join(import.meta.dir, '../src/data/generated');
const load = (name) => JSON.parse(fs.readFileSync(path.join(dir, name + '.json'), 'utf8'));
const report = path.join(dir, 'coverage.csv');
const quote = (s) =>
  '"' +
  String(s)
    .replace(/^[=+@-]/, "'$&")
    .replaceAll('"', '""') +
  '"';

export function coverage() {
  const items = load('game-items');
  const keys = new Set(items.map((i) => i.type));
  const found = load('item-found-in');
  const drops = load('item-drops');
  const contents = load('convertible-contents');
  const packs = packIndex(items, found);
  const maps = load('map-relations');
  const rewards = new Set(maps.flatMap((t) => t.chests.map((c) => c.type)));
  const scrolls = new Set(maps.map((t) => t.scrollCase.type));
  const shops = new Set(load('shops').flatMap((s) => s.items.map((i) => i.type)));
  const store = new Set(load('store').flatMap((s) => s.items.map((i) => i.type)));
  const potions = new Set(load('potions').flatMap((p) => p.recipes.map((r) => r.output.type)));
  const recipes = new Set(
    load('recipes')
      .filter((r) => (r.ingredients?.length && r.ingredient_source) || recipeNotes[r.type])
      .map((r) => r.result.type),
  );
  const parts = new Set(items.filter((i) => i.is_smashable).flatMap((i) => Object.keys(i.parts ?? {})));
  parts.delete('nothing_stat_item');
  const cheeses = new Set(load('catch-rate').cheeses.map((c) => c.type));
  const attraction = load('mice-attraction');
  const loot = load('mouse-drops');
  const rows = [];
  function gap(status, item, kind) {
    const url = 'https://mouse.rip/' + (kind === 'mouse' ? 'mice' : 'items') + '/' + item.type.replaceAll('_', '-');
    rows.push([status, item.name, item.type, url, kind]);
  }
  for (const item of items) {
    const { id, type, classification } = item;
    if (
      !(
        item.obtain_hint ||
        adventure(item) ||
        titleAchievement(item) ||
        drops[id]?.length ||
        found[id]?.length ||
        shops.has(type) ||
        recipes.has(type) ||
        potions.has(type) ||
        store.has(type) ||
        packs.sources.has(id) ||
        historicalSources[type] ||
        pastSources.has(type) ||
        archiveSightings.has(type) ||
        rewards.has(type) ||
        pastMapSource(item) ||
        springEggs.has(type) ||
        researchQuests.has(type) ||
        researchEnvelopes.get(type)?.points !== undefined ||
        type === 'library_point_collectible' ||
        parts.has(type)
      )
    ) {
      gap('No recorded acquisition source', item, classification);
    }
    if (
      classification === 'convertible' &&
      !(
        contents[id]?.length ||
        packs.fixed.has(id) ||
        packs.recorded.has(id) ||
        (pastSources.get(type)?.source && pastSources.get(type)?.rewards?.some((key) => keys.has(key))) ||
        scrolls.has(type) ||
        openingEffects[type] ||
        researchEnvelopes.has(type)
      )
    )
      gap('No recorded contents', item, classification);
    if (classification === 'bait' && !cheeses.has(type)) gap('No attraction sample for bait', item, classification);
  }
  // Keep special encounters open for rates even when a guide or historical sighting exists.
  for (const mouse of load('mice')) {
    if (!attraction[mouse.id]?.length) gap('No attraction sample for mouse', mouse, 'mouse');
    if (!loot[mouse.id]?.length) gap('No mouse-specific drop rate in regular feed', mouse, 'mouse');
  }
  return rows;
}

if (import.meta.main) {
  const rows = coverage();
  const csv =
    [['Status', 'Name', 'Game key', 'Page', 'Category'], ...rows].map((row) => row.map(quote).join(',')).join('\n') +
    '\n';
  const previous = fs.existsSync(report) ? fs.readFileSync(report, 'utf8') : '';
  const counts = Object.entries(Object.groupBy(rows, (row) => row[0])).map(
    ([label, values]) => '- ' + values.length + ' ' + label.toLowerCase(),
  );
  const oldRows = new Set(previous.trimEnd().split('\n').slice(1));
  const newRows = csv.trimEnd().split('\n').slice(1);
  const added = newRows.filter((r) => !oldRows.has(r)).length;
  const summary =
    [
      '## Catalog coverage',
      '',
      ...counts,
      '',
      rows.length + ' gaps. ' + added + ' rows added, ' + (oldRows.size - newRows.length + added) + ' removed.',
    ].join('\n') + '\n';
  console.log(summary);
  if (process.argv.includes('--check')) {
    if (previous !== csv) throw new Error('Run bun run report:coverage to refresh the catalog report.');
  } else {
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
    if (previous !== csv) fs.writeFileSync(report, csv);
  }
}
