import type { RawCatchRateData } from '@/lib/catch-rate/data';
import { sliceCatchRateData } from '@/lib/hunt-setup/slice';
import { poolSetupLoot } from '@/lib/setup-loot';
import {
  ANCIENT_RELIC,
  CONDENSED_CREATIVITY,
  FABLED_FERTILIZER,
  GIANTS_GOLDEN_KEY,
  GOLDEN_GOOSE,
  GOLDEN_GOOSE_FEATHER,
  MAGIC_ESSENCE,
} from '@/lib/beanstalk-items';
import type { SetupLoot } from '@/types';

import {
  BEANSTALK_BOSS_STAGE,
  BEANSTALK_STAGE,
  FLOORS,
  FLOOR_RULES,
  LOCATION_ID,
  ROOM_ITEMS,
  type Area,
  type AreaLoot,
  type Extras,
  type Loot,
  type Recipe,
  type Recipes,
} from './calc';

export const LOCATION = LOCATION_ID;

/** The slice of the catch rate data the planner needs: the Beanstalk's populations, Physical weapons, and every base and charm. */
export function beanstalkData(raw: RawCatchRateData): RawCatchRateData {
  return sliceCatchRateData(raw, { location: LOCATION, weapons: (row) => row[2] === 'physical' });
}

/** Per-catch amounts of `items` across the setups `match` picks, leaving out ones that never dropped. */
function perCatch(setups: readonly SetupLoot[], match: (setup: SetupLoot) => boolean, items: readonly string[]): Loot {
  const { loot } = poolSetupLoot(setups, match);
  const result: Loot = {};
  for (const item of items) {
    const amount = loot[item]?.per_catch ?? 0;
    if (amount > 0) result[item] = Math.round(amount * 10000) / 10000;
  }
  return result;
}

const MOUSE_EXTRAS = [ANCIENT_RELIC, CONDENSED_CREATIVITY] as const;
const GIANT_EXTRAS = [
  CONDENSED_CREATIVITY,
  GOLDEN_GOOSE_FEATHER,
  GIANTS_GOLDEN_KEY,
  GOLDEN_GOOSE,
  ANCIENT_RELIC,
] as const;

export interface BeanstalkLoot extends AreaLoot {
  dataThrough: string;
}

/**
 * The loot MHCT has recorded beyond what the rules fix: Ancient Relics and Condensed Creativity from the mice by
 * cheese, the bosses' random drops pooled over every cheese, and how a Mystery room splits its drops.
 */
export function beanstalkLoot(file: { data_through: string; setups: SetupLoot[] }): BeanstalkLoot {
  const { setups } = file;
  const cheesesAt = (stage: string) =>
    [...new Set(setups.filter((setup) => setup.stage === stage).map((setup) => setup.cheese))].sort();
  const miceExtras = (stage: string) =>
    Object.fromEntries(
      cheesesAt(stage).map((cheese) => [
        cheese,
        perCatch(setups, (setup) => setup.stage === stage && setup.cheese === cheese, MOUSE_EXTRAS),
      ]),
    );

  const extras = {
    beanstalk: {
      mice: miceExtras(BEANSTALK_STAGE),
      boss: perCatch(setups, (setup) => setup.stage === BEANSTALK_BOSS_STAGE, [CONDENSED_CREATIVITY, ANCIENT_RELIC]),
    },
  } as Record<Area, Extras>;
  const mystery: BeanstalkLoot['mystery'] = {};
  for (const floor of FLOORS) {
    const { stage } = FLOOR_RULES[floor];
    // The King always drops one Ancient Relic (in the rules), but his Fabled Fertilizer is random.
    const giantItems =
      floor === 'great_hall'
        ? [...GIANT_EXTRAS.filter((item) => item !== ANCIENT_RELIC), FABLED_FERTILIZER]
        : GIANT_EXTRAS;
    extras[floor] = {
      mice: miceExtras(stage),
      boss: perCatch(setups, (setup) => setup.stage.startsWith(`${stage} Giant`), giantItems),
    };
    if (FLOOR_RULES[floor].rooms.includes('mystery')) {
      const { loot } = poolSetupLoot(
        setups,
        (setup) => setup.stage === stage && setup.mhct_stage.endsWith(' - Mystery'),
      );
      mystery[floor] = Object.fromEntries(
        ROOM_ITEMS.map((item) => [item, Math.round((loot[item]?.chance ?? 0) * 10000) / 10000]),
      );
    }
  }
  return { extras, mystery, dataThrough: file.data_through };
}

interface ShopListing {
  type: string;
  gold_cost: number;
  item_costs: { type: string; quantity: number }[];
}

/** Pieces a Magic Essence recipe gives, per MHWiki's Cheese Shoppe tables. */
const ESSENCE_PIECES = 2;

/**
 * Cheese recipes from the Bountiful Beanstalk Cheese Shoppe. Each Beanster cheese has a plain recipe and a pack that
 * takes a Magic Essence for two pieces.
 */
export function beanstalkRecipes(shops: readonly { id: string; items: readonly ShopListing[] }[]): Recipes {
  const shop = shops.find((entry) => entry.id === LOCATION);
  const recipes: Recipes = {};
  if (!shop) return recipes;
  const toRecipe = (listing: ShopListing, pieces: number): Recipe => ({
    gold: listing.gold_cost,
    items: Object.fromEntries(listing.item_costs.map((cost) => [cost.type, cost.quantity])),
    pieces,
  });
  for (const listing of shop.items) {
    if (listing.type.endsWith('_cheese')) {
      recipes[listing.type] = { ...recipes[listing.type], plain: toRecipe(listing, 1) };
    }
    const pack = listing.type.match(/^(.+)_pack_small_convertible$/);
    if (pack && listing.item_costs.some((cost) => cost.type === MAGIC_ESSENCE)) {
      const cheese = `${pack[1]}_cheese`;
      recipes[cheese] = { ...recipes[cheese], essence: toRecipe(listing, ESSENCE_PIECES) };
    }
  }
  return recipes;
}

/** What the General Store sells for Golden Goose Eggs and Golden Geese, for the goal's hint. */
export function eggPrices(shops: readonly { id: string; items: readonly (ShopListing & { name: string })[] }[]) {
  const shop = shops.find((entry) => entry.id === LOCATION);
  return (shop?.items ?? [])
    .filter((listing) =>
      listing.item_costs.some((cost) => cost.type === 'golden_goose_egg_stat_item' || cost.type === GOLDEN_GOOSE),
    )
    .map((listing) => ({
      type: listing.type,
      name: listing.name,
      costs: listing.item_costs.map((cost) => ({ type: cost.type, quantity: cost.quantity })),
    }));
}

export type EggPrice = ReturnType<typeof eggPrices>[number];
