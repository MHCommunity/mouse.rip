import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  cheeseCraftingMarkdown,
  cheeseSections,
  conversions,
  shopListings,
  sourcePhrases,
  type RawPotion,
} from '@/lib/cheese-crafting';
import { unlockText } from '@/lib/recipe-unlocks';

const sections = cheeseSections();
const cheese = (type: string) => sections.flatMap((section) => section.cheeses).find((entry) => entry.type === type);
const sectionOf = (type: string) =>
  sections.find((section) => section.cheeses.some((entry) => entry.type === type))?.id;

describe('cheese crafting guide', () => {
  test('the checked-in guide matches the game data (run bun scripts/cheese-crafting-guide.ts)', () => {
    const file = readFileSync(join(process.cwd(), 'src/content/guides/cheese-crafting.md'), 'utf8');
    expect(cheeseCraftingMarkdown(sections)).toBe(file);
  });

  test('puts each cheese under the region where it is hunted', () => {
    expect(sectionOf('gouda_cheese')).toBe('standard');
    expect(sectionOf('ancient_cheese')).toBe('bristle-woods');
    expect(sectionOf('inferno_havarti_cheese')).toBe('tribal-isles');
    expect(sectionOf('checkmate_cheese')).toBe('rodentia');
    // No attraction data, so the item's own tag places it.
    expect(sectionOf('fusion_fondue_cheese')).toBe('rodentia');
    expect(cheese('fusion_fondue_cheese')?.home?.name).toBe('Crystal Library');
    expect(sectionOf('cupcake_cheese')).toBe('events');
  });

  test('lists recipes with their unlocks, and potions both ways', () => {
    const inferno = cheese('inferno_havarti_cheese')!;
    expect(inferno.crafts[0].ingredients.map((part) => part.name)).toContain('Fire Salt');
    expect(unlockText(inferno.crafts[0].unlock!)).toContain('Elub Chieftain Mouse');
    const ancient = cheese('ancient_cheese')!;
    expect(ancient.madeBy.map((row) => row.input.name)).toEqual(['SUPER|brie+', 'Brie Cheese']);
    const radioactive = cheese('radioactive_blue_cheese')!;
    expect(radioactive.convertsTo.map((row) => row.output.name)).toContain('Rancid Radioactive Blue Cheese');
    // Standard cheese feeds dozens of potions; each area cheese lists its own instead.
    expect(cheese('brie_cheese')?.convertsTo).toEqual([]);
  });

  test('hunting places link to their location pages, sub-areas to their parent', () => {
    expect(cheese('lunaria_camembert_cheese')?.hunts).toEqual([
      { name: 'Twisted Garden', href: '/locations/living-garden' },
    ]);
  });
});

describe('conversions', () => {
  const potion: RawPotion = {
    id: 1,
    type: 'test_potion',
    name: 'Test Potion',
    recipes: [
      {
        input: { type: 'a', name: 'A', quantity: 8 },
        output: { type: 'b', name: 'B', quantity: 8 },
        gold_cost: 5,
        title_required: 'hero',
      },
      {
        input: { type: 'a', name: 'A', quantity: 6 },
        output: { type: 'b', name: 'B', quantity: 6 },
        gold_cost: 5,
        title_required: 'novice',
      },
      {
        input: { type: 'c', name: 'C', quantity: 3 },
        output: { type: 'b', name: 'B', quantity: 3 },
        gold_cost: 9,
        title_required: 'novice',
      },
    ],
  };

  test('takes the lowest title row and the most a higher title gets', () => {
    expect(conversions([potion])).toEqual([
      {
        potion: { type: 'test_potion', name: 'Test Potion' },
        input: { type: 'a', name: 'A', quantity: 6 },
        output: { type: 'b', name: 'B', quantity: 6 },
        gold: 5,
        most: { quantity: 8, title: 'Hero' },
      },
      {
        potion: { type: 'test_potion', name: 'Test Potion' },
        input: { type: 'c', name: 'C', quantity: 3 },
        output: { type: 'b', name: 'B', quantity: 3 },
        gold: 9,
      },
    ]);
  });
});

describe('sources', () => {
  test('shops come first, with event shops marked', () => {
    const listings = shopListings(
      [
        { id: 'meadow', name: 'Meadow', items: [{ type: 'x', gold_cost: 10, item_costs: [], requirements: [] }] },
        {
          id: 'winter_hunt_grove',
          name: 'Cinnamon Hill',
          items: [{ type: 'x', gold_cost: 5, item_costs: [], requirements: [] }],
        },
      ],
      'x',
    );
    expect(listings.map((listing) => [listing.shop.name, listing.event])).toEqual([
      ['Meadow', false],
      ['Cinnamon Hill', true],
    ]);
  });

  test('describes where an ingredient comes from', () => {
    const [shops, drops] = sourcePhrases('coconut_milk_craft_item');
    expect(shops).toStartWith('sold at [Cape Clawed](/locations/cape-clawed) (800 gold)');
    expect(drops).toStartWith('dropped by [');
    expect(sourcePhrases('fire_salt_craft_item').join(' ')).toContain('[Magma Carrier Mouse](/mice/magma-carrier)');
  });

  test('names a potion’s rank bonus and gold cost in the text', () => {
    expect(cheeseCraftingMarkdown(sections)).toContain(
      '[Ancient Potion](/items/ancient-cheese-potion) turns 6 [SUPER|brie+](/items/super-brie-cheese) into 6 pieces (800 gold per potion, or 16 at Count).',
    );
  });
});
