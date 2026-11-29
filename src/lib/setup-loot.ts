import type { SetupLoot, SetupLootItem } from '@/types';

export interface PooledLoot {
  catches: number;
  /** By item type. An item missing from every setup isn't listed. */
  loot: Record<string, SetupLootItem>;
}

/**
 * Loot per catch across every setup `match` picks, each weighted by its catches. It starts from the every-charm rows
 * and takes out the catches with `exceptCharms`, for charms whose loot a calculator adds on its own. A charm too
 * rarely used to have a row of its own stays in.
 */
export function poolSetupLoot(
  setups: readonly SetupLoot[],
  match: (setup: SetupLoot) => boolean,
  exceptCharms: ReadonlySet<string> = new Set(),
): PooledLoot {
  let catches = 0;
  const totals: Record<string, { total: number; drops: number }> = {};
  const add = (setup: SetupLoot, sign: 1 | -1) => {
    catches += sign * setup.catches;
    for (const [type, item] of Object.entries(setup.loot)) {
      totals[type] ??= { total: 0, drops: 0 };
      totals[type].total += sign * item.per_catch * setup.catches;
      totals[type].drops += sign * item.chance * setup.catches;
    }
  };
  for (const setup of setups) {
    if (!match(setup)) continue;
    if (setup.charm === null) add(setup, 1);
    else if (exceptCharms.has(setup.charm)) add(setup, -1);
  }
  if (catches <= 0) return { catches: 0, loot: {} };
  const loot = Object.fromEntries(
    Object.entries(totals).map(([type, { total, drops }]) => [
      type,
      { per_catch: Math.max(0, total / catches), chance: Math.max(0, drops / catches) },
    ]),
  );
  return { catches, loot };
}
