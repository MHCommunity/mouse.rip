import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { ChevronDownIcon, TrophyIcon } from '@heroicons/react/20/solid';
import { useMemo, useState } from 'react';

import { PowerTypeName } from '@/components/power-type';
import { bestInSlot, compareCharms, type RankedSetup } from '@/lib/catch-rate/best-setup';
import type { Catalog } from '@/lib/catch-rate/data';
import type { Setup } from '@/lib/catch-rate/engine';
import { percent } from '@/lib/catch-rate/share';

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
  const [open, setOpen] = useState(false);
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
      <Popover open={open} onOpenChange={setOpen}>
        <div className="grid grid-cols-[minmax(0,1fr)_2.75rem]">
          <Button
            variant="outline"
            className="rounded-r-none border-r-0"
            onClick={() => choose(bestInSlot(setup, catalog, catchRate)[0])}
            title="Choose the weapon and base with the highest catch rate for this hunt"
          >
            <TrophyIcon aria-hidden /> Use the best weapon and base
          </Button>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className="rounded-l-none px-0 aria-expanded:border-ring aria-expanded:bg-accent"
              aria-label="More best gear options"
            >
              <ChevronDownIcon aria-hidden />
            </Button>
          </PopoverTrigger>
        </div>
        <PopoverContent aria-label="Best gear options" align="end" className="p-1.5">
          <SlotOptions
            setup={setup}
            catalog={catalog}
            onPick={(result) => {
              setOpen(false);
              choose(result);
            }}
          />
        </PopoverContent>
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
      {ranked.length > 0 && <p className="px-2 py-1.5 text-sm text-muted-foreground">Weapon and base · catch rate</p>}
      {ranked.map((result) => (
        <Button
          variant="ghost"
          className="w-full justify-between px-2"
          key={result.trap.powerType}
          onClick={() => onPick(result)}
        >
          <PowerTypeName type={result.trap.powerType} />
          <span>{percent(result.catchRate * 100)}</span>
        </Button>
      ))}
      {!ranked.length && <p className="px-2 py-1.5 text-sm text-muted-foreground">No matching weapon and base.</p>}
      {(setup.weapon || setup.base) && <p className="px-2 py-1.5 text-sm text-muted-foreground">Change one item</p>}
      {setup.base && (
        <Button variant="ghost" className="w-full justify-start px-2" onClick={() => changeSlot('weapon')}>
          Best weapon
        </Button>
      )}
      {setup.weapon && (
        <Button variant="ghost" className="w-full justify-start px-2" onClick={() => changeSlot('base')}>
          Best base
        </Button>
      )}
      {setup.weapon && setup.base && (
        <Button variant="ghost" className="w-full justify-start px-2" onClick={() => changeSlot('charm')}>
          Best charm
        </Button>
      )}
    </>
  );
}
