import { PRESTIGE_BASES } from '@/lib/catch-rate/special';
import { BONUSES } from '@/lib/catch-rate/bonuses';
import type { Setup } from '@/lib/catch-rate/engine';
import { BONUS_LIMITS, EMPTY_SETUP, EXTRA_LIMITS } from '@/lib/catch-rate/options';
import { Bonuses } from './bonuses';
import { NumberField } from './fields';

export interface RegionalBonuses {
  umbraFloor: number | undefined;
  goldenShield: boolean;
  riftstalker: boolean;
  bonuses: string[];
  dragonsMight: boolean;
  bonusPower: number | undefined;
  bonusLuck: number | undefined;
}

export function savedGear(setup: Setup) {
  return {
    base: setup.base,
    bonusPower: setup.bonusPower,
    bonusLuck: setup.bonusLuck,
    umbraFloor: setup.extras.umbraFloor ?? 0,
    ...selectedBonuses(setup),
  };
}

function selectedBonuses(setup: Setup) {
  return {
    goldenShield: setup.goldenShield,
    riftstalker: setup.riftstalker,
    bonuses: setup.bonuses ?? [],
    dragonsMight: !!setup.extras.dragonsMight,
  };
}

export function validBonuses({ bonuses, dragonsMight, umbraFloor }: RegionalBonuses) {
  return (
    (umbraFloor === undefined || Number.isFinite(umbraFloor)) &&
    typeof dragonsMight === 'boolean' &&
    Array.isArray(bonuses) &&
    bonuses.every((key) => BONUSES.has(key)) &&
    new Set(bonuses).size === bonuses.length
  );
}

/** Regional plans have their own progress fields. Only copy the shared trap bonuses. */
export function RegionalBonusFields({
  entries,
  location,
  powerTypes,
  onChange,
}: {
  entries: RegionalBonuses & { base: string };
  location: string;
  powerTypes: readonly string[];
  onChange: (changes: Partial<RegionalBonuses>) => void;
}) {
  const { goldenShield, riftstalker, bonuses, dragonsMight, bonusPower, bonusLuck } = entries;
  return (
    <>
      {PRESTIGE_BASES.has(entries.base) && (
        <NumberField
          label="Highest Umbra floor"
          value={entries.umbraFloor}
          min={0}
          max={EXTRA_LIMITS.umbra}
          onChange={(umbraFloor) => onChange({ umbraFloor })}
        />
      )}
      <Bonuses
        compact
        powerTypes={powerTypes}
        setup={{
          ...EMPTY_SETUP,
          location,
          goldenShield,
          riftstalker,
          bonuses,
          extras: { dragonsMight },
        }}
        onChange={(setup) => onChange(selectedBonuses(setup))}
      />
      <div className="grid grid-cols-2 items-end gap-3">
        <NumberField
          stat="power_bonus"
          fractional
          label="Power bonus %"
          value={bonusPower}
          min={BONUS_LIMITS.power.min}
          max={BONUS_LIMITS.power.max}
          onChange={(value) => onChange({ bonusPower: value })}
        />
        <NumberField
          stat="luck"
          fractional
          label="Luck"
          value={bonusLuck}
          min={BONUS_LIMITS.luck.min}
          max={BONUS_LIMITS.luck.max}
          onChange={(value) => onChange({ bonusLuck: value })}
        />
      </div>
    </>
  );
}
