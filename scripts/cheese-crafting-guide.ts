/**
 * Writes the cheese crafting guide from the game data: bun scripts/cheese-crafting-guide.ts
 * Run it after `bun run update:data` so the guide matches the recipes, potions, and shops.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cheeseCraftingMarkdown } from '../src/lib/cheese-crafting';

const file = join(import.meta.dir, '..', 'src', 'content', 'guides', 'cheese-crafting.md');
writeFileSync(file, cheeseCraftingMarkdown());
console.log('Wrote ' + file);
