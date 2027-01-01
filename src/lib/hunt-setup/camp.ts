import type { Catalog } from '../catch-rate/data';
import { applyChanges, cheeseType, EMPTY_SETUP, pickerStage } from './options';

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
    // What the export asks for, in the estimator's terms: no stage is '-', no charm is '', and an Iceberg stage
    // is named without its base ("Bombing Run (Magnet)" is "Bombing Run"; the base picks the version).
    const text = (entry: unknown) => (typeof entry === 'string' ? entry : '');
    const wanted = {
      stage: pickerStage(text(value.stage)) || '-',
      cheese: text(value.cheese),
      charm: text(value.charm),
    };
    const setup = applyChanges(
      catalog,
      {
        ...EMPTY_SETUP,
        location: value.location,
        stage: wanted.stage,
        cheese: catalog.cheeseName.has(wanted.cheese) ? wanted.cheese : '',
        weapon: value.weapon,
        base: value.base,
        charm: catalog.charms.has(wanted.charm) ? wanted.charm : '',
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
      // Only a setting the data couldn't take as asked: a stage or cheese it replaced, or a charm it doesn't know.
      adjusted: cheeseType(setup) !== wanted.cheese || setup.stage !== wanted.stage || setup.charm !== wanted.charm,
    };
  } catch {
    return;
  }
}
