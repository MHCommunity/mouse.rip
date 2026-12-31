/** Item types the Bountiful Beanstalk calculator works with. Shared by the page and scripts/beanstalk-loot.ts. */

export const MAGIC_BEAN = 'magic_bean_stat_item';
export const LAVISH_LAPIS_BEAN = 'lavish_lapis_bean_stat_item';
export const ROYAL_RUBY_BEAN = 'royal_ruby_bean_stat_item';
export const GOLDEN_HARP_STRING = 'golden_harp_string_stat_item';
export const GOLDEN_GOOSE_EGG = 'golden_goose_egg_stat_item';
export const CONDENSED_CREATIVITY = 'condensed_creativity_stat_item';
export const FABLED_FERTILIZER = 'fabled_fertilizer_stat_item';
export const GOLDEN_GOOSE_FEATHER = 'golden_goose_feather_stat_item';
export const GIANTS_GOLDEN_KEY = 'giant_golden_key_stat_item';
export const GOLDEN_GOOSE = 'golden_goose_stat_item';
export const ANCIENT_RELIC = 'ancient_relic_collectible';

export const BEANSTER = 'beanster_cheese';
export const LAVISH_BEANSTER = 'lavish_beanster_cheese';
export const LEAPING_LAVISH_BEANSTER = 'leaping_lavish_beanster_cheese';
export const ROYAL_BEANSTER = 'royal_beanster_cheese';
export const MAGIC_ESSENCE = 'magic_essence_craft_item';

export const ITEM_NAME: Record<string, string> = {
  [MAGIC_BEAN]: 'Magic Bean',
  [LAVISH_LAPIS_BEAN]: 'Lavish Lapis Bean',
  [ROYAL_RUBY_BEAN]: 'Royal Ruby Bean',
  [GOLDEN_HARP_STRING]: 'Golden Harp String',
  [GOLDEN_GOOSE_EGG]: 'Golden Goose Egg',
  [CONDENSED_CREATIVITY]: 'Condensed Creativity',
  [FABLED_FERTILIZER]: 'Fabled Fertilizer',
  [GOLDEN_GOOSE_FEATHER]: 'Golden Goose Feather',
  [GIANTS_GOLDEN_KEY]: "Giant's Golden Key",
  [GOLDEN_GOOSE]: 'Golden Goose',
  [ANCIENT_RELIC]: 'Ancient Relic',
  [BEANSTER]: 'Beanster Cheese',
  [LAVISH_BEANSTER]: 'Lavish Beanster Cheese',
  [LEAPING_LAVISH_BEANSTER]: 'Leaping Lavish Beanster Cheese',
  [ROYAL_BEANSTER]: 'Royal Beanster Cheese',
  [MAGIC_ESSENCE]: 'Magic Essence',
};

/** What beanstalk-loot.json keeps from MHCT's loot. */
export const BEANSTALK_LOOT_ITEMS = [
  MAGIC_BEAN,
  LAVISH_LAPIS_BEAN,
  ROYAL_RUBY_BEAN,
  GOLDEN_HARP_STRING,
  GOLDEN_GOOSE_EGG,
  CONDENSED_CREATIVITY,
  FABLED_FERTILIZER,
  GOLDEN_GOOSE_FEATHER,
  GIANTS_GOLDEN_KEY,
  GOLDEN_GOOSE,
  ANCIENT_RELIC,
] as const;

const PLURAL: Record<string, string> = {
  [GOLDEN_GOOSE]: 'Golden Geese',
  [FABLED_FERTILIZER]: 'Fabled Fertilizer',
  [CONDENSED_CREATIVITY]: 'Condensed Creativity',
  [MAGIC_ESSENCE]: 'Magic Essence',
};

/** An item's name for a count of `count`: "1 Golden Goose", "3 Golden Geese". */
export function itemNameFor(type: string, count: number): string {
  const name = ITEM_NAME[type] ?? type;
  return count === 1 ? name : (PLURAL[type] ?? `${name}s`);
}
