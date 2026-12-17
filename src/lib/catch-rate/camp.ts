import type { Catalog } from './data';
import { applyChanges, cheeseType, EMPTY_SETUP } from './options';

export interface OwnedItems {
  weapons: string[];
  bases: string[];
  charms: string[];
}

/** Accept only MouseHunt Improved's explicit export. Ignore unknown items from newer game data. */
export function parseCamp(raw: string, catalog: Catalog) {
  if (!raw || raw.length > 100000) return;
  try {
    const data = JSON.parse(raw);
    if (data?.format !== 'mouse.rip/camp/1') return;
    const value = data.setup;
    if (
      !catalog.locationName.has(value.location) ||
      !catalog.weapons.has(value.weapon) ||
      !catalog.bases.has(value.base) ||
      typeof value.goldenShield !== 'boolean'
    )
      return;
    const setup = applyChanges(
      catalog,
      {
        ...EMPTY_SETUP,
        location: value.location,
        stage:
          typeof value.stage === 'string'
            ? value.stage.replace(/ \((Magnet|Hearthstone|Ultimate Iceberg)\)$/, '')
            : '-',
        cheese: catalog.cheeseName.has(value.cheese) ? value.cheese : '',
        weapon: value.weapon,
        base: value.base,
        charm: catalog.charms.has(value.charm) ? value.charm : '',
        goldenShield: value.goldenShield,
      },
      {},
    );
    const known = (values: unknown, map: Map<string, unknown>) =>
      Array.isArray(values) ? [...new Set<string>(values.filter((type) => map.has(type)))] : [];
    const owned = {
      weapons: known(data.owned?.weapons, catalog.weapons),
      bases: known(data.owned?.bases, catalog.bases),
      charms: known(data.owned?.charms, catalog.charms),
    };
    return {
      setup,
      owned: owned.weapons.length && owned.bases.length ? owned : undefined,
      adjusted: cheeseType(setup) !== value.cheese || setup.stage !== value.stage || setup.charm !== value.charm,
    };
  } catch {
    return;
  }
}
