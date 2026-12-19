import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import { ChevronDownIcon, TrophyIcon } from '@heroicons/react/20/solid';
import { useMemo, useState } from 'react';

import { PowerTypeName } from '@/components/power-type';
import { bestInSlot, compareCharms, type RankedSetup } from '@/lib/catch-rate/best-setup';
import type { Catalog } from '@/lib/catch-rate/data';
import type { Setup } from '@/lib/catch-rate/engine';
import { percent } from '@/lib/catch-rate/share';
import styles from './setup.module.css';

type Gear = Pick<Setup, 'weapon' | 'base' | 'charm'>;
const catchRate = { kind: 'catchRate' } as const;

export function BestInSlot({
  setup,
  catalog,
  onChange,
}: {
  setup: Setup;
  catalog: Catalog;
  onChange: (change: Gear) => void;
}) {
  const [feedback, setFeedback] = useState<{ gear: Gear; previous?: Gear; message?: string }>();
  const { weapon, base, charm } = setup;
  const current = { weapon, base, charm };
  const matching = feedback?.gear.weapon === weapon && feedback.gear.base === base && feedback.gear.charm === charm;
  const choose = (result?: RankedSetup) => {
    if (!result) {
      setFeedback({ gear: current, message: 'No matching setup. Try another charm or cheese.' });
      return;
    }
    if (weapon === result.weapon && base === result.base && charm === result.charm) {
      setFeedback({ gear: current, previous: matching ? feedback.previous : undefined, message: 'Already equipped.' });
      return;
    }
    const gear = { weapon: result.weapon, base: result.base, charm: result.charm };
    const changed = (['weapon', 'base', 'charm'] as const).filter((slot) => gear[slot] !== current[slot]);
    const slots = changed.length > 1 ? changed.slice(0, -1).join(', ') + ' and ' + changed.at(-1) : changed[0];
    setFeedback({ gear, previous: current, message: `Changed to the best ${slots} for catch rate.` });
    onChange(gear);
  };
  return (
    <div>
      <Popover className={styles.bestSlot}>
        <button
          type="button"
          onClick={() => choose(bestInSlot(setup, catalog, catchRate)[0])}
          title="Choose the weapon and base with the highest catch rate for this hunt"
        >
          <TrophyIcon width={18} aria-hidden /> Use the best weapon and base
        </button>
        <PopoverButton aria-label="More best gear options">
          <ChevronDownIcon width={18} aria-hidden />
        </PopoverButton>
        <PopoverPanel className={styles.slotOptions}>
          {({ close }) => (
            <SlotOptions
              setup={setup}
              catalog={catalog}
              onPick={(result) => {
                close();
                choose(result);
              }}
            />
          )}
        </PopoverPanel>
      </Popover>
      <div role="status" className="mt-1 flex flex-wrap gap-2 text-xs text-(--muted) empty:hidden">
        {matching && feedback.message}
        {matching && feedback.previous && (
          <button
            type="button"
            className="font-medium text-(--plum) underline"
            onClick={() => {
              if (feedback.previous) onChange(feedback.previous);
              setFeedback(undefined);
            }}
          >
            Undo
          </button>
        )}
      </div>
    </div>
  );
}

// Mount only while the menu is open. Editing a regular setup never needs a full gear search.
function SlotOptions({
  setup,
  catalog,
  onPick,
}: {
  setup: Setup;
  catalog: Catalog;
  onPick: (result?: RankedSetup) => void;
}) {
  const ranked = useMemo(() => bestInSlot(setup, catalog, catchRate), [setup, catalog]);
  const changeSlot = (slot: keyof Gear) => {
    if (slot === 'charm') {
      onPick(compareCharms(setup, catalog, [...catalog.charms.keys()], catchRate)[0]);
      return;
    }
    onPick(
      bestInSlot(setup, catalog, catchRate, {
        weapons: slot === 'weapon' ? [...catalog.weapons.keys()] : [setup.weapon],
        bases: slot === 'base' ? [...catalog.bases.keys()] : [setup.base],
        charms: [],
      })[0],
    );
  };
  return (
    <>
      {ranked.length > 0 && <p>Weapon and base · catch rate</p>}
      {ranked.map((result) => (
        <button type="button" key={result.trap.powerType} onClick={() => onPick(result)}>
          <PowerTypeName type={result.trap.powerType} />
          <span>{percent(result.catchRate * 100)}</span>
        </button>
      ))}
      {!ranked.length && <p>No matching weapon and base.</p>}
      {(setup.weapon || setup.base) && <p>Change one item</p>}
      {setup.base && (
        <button type="button" onClick={() => changeSlot('weapon')}>
          Best weapon
        </button>
      )}
      {setup.weapon && (
        <button type="button" onClick={() => changeSlot('base')}>
          Best base
        </button>
      )}
      {setup.weapon && setup.base && (
        <button type="button" onClick={() => changeSlot('charm')}>
          Best charm
        </button>
      )}
    </>
  );
}
