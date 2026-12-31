'use client';

import React, { useRef } from 'react';

import { ChoiceGroup } from '@/components/field-guide/choice-group';
import { SavedPicker } from '@/components/field-guide/saved-setups';
import { ItemPicker } from '@/components/item-picker';
import { ManualTrap } from '@/app/catch-rate-estimator/manual';
import { useItemOptions } from '@/app/catch-rate-estimator/fields';
import { buildCatalog, type Catalog } from '@/lib/catch-rate/data';
import { loadCatchRateData } from '@/lib/client-index';
import { useClientIndex } from '@/lib/use-client-index';
import { ESTIMATOR_STORAGE_KEY, hasTrap, setupFromParams } from '@/lib/hunt-setup/options';
import { useSaved } from '@/lib/hunt-setup/saved';
import { EMPTY_TRAP, setupAt, trapOf, type HunterTrap } from '@/lib/hunter-trap';

const NOWHERE = { location: '', stage: '-', cheese: '' };

let catalog: Promise<Catalog> | undefined;
/** Built once a visit, and tried again after a failed load. */
const loadCatalog = () =>
  (catalog ??= loadCatchRateData()
    .then(buildCatalog)
    .catch((error: unknown) => {
      catalog = undefined;
      throw error;
    }));

/** The catch rate data, requested only once `enabled`: it's large, and these tools work without it. */
export function useLazyCatalog(enabled: boolean) {
  return useClientIndex(loadCatalog, enabled);
}

/**
 * A weapon, base, and charm, or the totals the game shows, for tools that work out catch rates at many locations.
 * Offers the catch rate estimator's last setup and the hunter's saved setups as a starting point.
 */
export function HunterTrapFields({
  catalog,
  trap,
  onChange,
}: {
  catalog: Catalog;
  trap: HunterTrap;
  onChange: (trap: HunterTrap) => void;
}) {
  const options = useItemOptions(catalog, setupAt(trap, NOWHERE));
  const stored = useSaved(ESTIMATOR_STORAGE_KEY);
  const last = stored ? setupFromParams(new URLSearchParams(stored)) : undefined;
  const recent =
    last && hasTrap(last)
      ? { setup: last, location: catalog.locationName.get(last.location) ?? 'any location' }
      : undefined;
  // Switching to totals and back keeps the gear that was picked.
  const gear = useRef<HunterTrap>(EMPTY_TRAP);
  const choose = (changes: Partial<HunterTrap>) => onChange({ ...trap, ...changes });

  return (
    <div className="space-y-4">
      <SavedPicker
        label="Load a saved setup"
        recent={recent}
        accepts={(setup) => hasTrap(setup)}
        onPick={(setup) => onChange(trapOf(setup))}
      />
      <ChoiceGroup
        label="Trap input"
        options={[
          { value: 'gear', label: 'Choose gear' },
          { value: 'manual', label: 'Enter stats' },
        ]}
        value={trap.manual ? 'manual' : 'gear'}
        onChange={(mode) => {
          if ((mode === 'manual') === Boolean(trap.manual)) return;
          if (mode === 'manual') {
            gear.current = trap;
            onChange({ ...EMPTY_TRAP, manual: { powerType: '' } });
          } else onChange(gear.current);
        }}
      />
      {trap.manual ? (
        <ManualTrap totals={trap.manual} onChange={(manual) => choose({ manual })} />
      ) : (
        <>
          <ItemPicker
            label="Weapon"
            options={options.weapons}
            value={trap.weapon}
            onChange={(weapon) => choose({ weapon })}
          />
          <ItemPicker label="Base" options={options.bases} value={trap.base} onChange={(base) => choose({ base })} />
          <ItemPicker
            label="Charm"
            options={options.charms}
            value={trap.charm}
            onChange={(charm) => choose({ charm })}
            placeholder="No charm"
            clearable
            clearLabel="No charm"
          />
        </>
      )}
    </div>
  );
}
