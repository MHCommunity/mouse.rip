import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { ChevronDownIcon, TrophyIcon } from '@heroicons/react/20/solid';
import { useEffect, useRef, useState } from 'react';

import { PowerTypeName } from '@/components/power-type';
import {
  bestInSlot,
  bestInSlotInTurns,
  compareCharms,
  score,
  type Goal,
  powerTypeCount,
  type RankedSetup,
} from '@/lib/catch-rate/best-setup';
import type { Catalog } from '@/lib/catch-rate/data';
import type { Setup } from '@/lib/catch-rate/engine';
import { setupToParams } from '@/lib/catch-rate/options';
import { percent } from '@/lib/catch-rate/share';
import { formatCount } from '@/utils';

const list = new Intl.ListFormat('en', { type: 'conjunction' });

type Gear = Pick<Setup, 'weapon' | 'base' | 'charm'>;

const SEARCHING = 'Comparing every weapon and base…';

export function BestInSlot({
  setup,
  target,
  catalog,
  onChange,
}: {
  setup: Setup;
  target: string;
  catalog: Catalog;
  onChange: (change: Gear) => void;
}) {
  const goal: Goal = target ? { kind: 'mouse', mouse: target } : { kind: 'catchRate' };
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ gear: Gear; previous?: Gear; message?: string }>();
  // Every weapon with every base is about 35,000 traps: long enough on a phone to freeze the page. The search runs
  // in short turns instead, only when the menu or the button asks for it, and its answer is kept for this setup.
  const inputs = setupToParams(setup).toString();
  const [ranked, setRanked] = useState<{ inputs: string; results: RankedSetup[] }>();
  const best = ranked?.inputs === inputs ? ranked.results : undefined;
  // The setup the button was pressed for. A setup changed since then no longer waits for an answer.
  const [pressedFor, setPressedFor] = useState<string>();
  const waiting = pressedFor === inputs;
  // The same, for the search to read when it finishes: the button can be pressed while the menu's search runs.
  const pressed = useRef<string>(undefined);
  const searching = (open || waiting) && !best;
  const { weapon, base, charm } = setup;
  const current = { weapon, base, charm };
  const matching = feedback?.gear.weapon === weapon && feedback.gear.base === base && feedback.gear.charm === charm;
  const choose = (result?: RankedSetup) => {
    if (!result || score(result, goal) <= 0) {
      setFeedback({ gear: current, message: 'No matching setup. Try another charm or cheese.' });
      return;
    }
    if (weapon === result.weapon && base === result.base && charm === result.charm) {
      setFeedback({ gear: current, previous: matching ? feedback.previous : undefined, message: 'Already equipped.' });
      return;
    }
    const gear = { weapon: result.weapon, base: result.base, charm: result.charm };
    const changed = (['weapon', 'base', 'charm'] as const).filter((slot) => gear[slot] !== current[slot]);
    const slots = list.format(changed);
    setFeedback({
      gear,
      previous: current,
      message: `Changed to the best ${slots} for ${catalog.mice.get(target)?.name ?? 'catch rate'}.`,
    });
    onChange(gear);
  };
  useEffect(() => {
    if (!searching) return;
    const controller = new AbortController();
    bestInSlotInTurns(setup, catalog, goal, controller.signal).then(
      (results) => {
        if (controller.signal.aborted) return;
        setRanked({ inputs, results });
        if (pressed.current !== inputs) return;
        pressed.current = undefined;
        setPressedFor(undefined);
        choose(results[0]);
      },
      // Stopped: the setup changed, or the menu closed with nothing waiting for the answer.
      () => {},
    );
    return () => controller.abort();
    // `inputs` is the setup's contents; the setup object and `choose` are new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searching, inputs, catalog]);
  const menuStatus = !open
    ? ''
    : !best
      ? SEARCHING
      : best.length > 0
        ? `Catch rates are ready for ${formatCount(best.length, 'power type')}.`
        : 'No matching weapon and base.';
  return (
    <div>
      <Popover open={open} onOpenChange={setOpen}>
        <div className="grid grid-cols-[minmax(0,1fr)_2.75rem]">
          <Button
            variant="outline"
            className="rounded-r-none border-r-0"
            // Not `disabled`, which would drop the keyboard's place on the page while the search runs.
            aria-disabled={waiting || undefined}
            onClick={() => {
              if (best) choose(best[0]);
              else if (!waiting) {
                pressed.current = inputs;
                setPressedFor(inputs);
              }
            }}
            title={
              target
                ? 'Choose gear for this mouse'
                : 'Choose the weapon and base with the highest catch rate for this hunt'
            }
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
        <PopoverContent
          aria-label="Best gear options"
          align="end"
          className="p-1.5"
          // Start on the first rate when the rates are there, and on the menu itself while they are on their way.
          // Its other buttons come after the rates, and starting on one of those would put the rates behind it.
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            const menu = event.currentTarget as HTMLElement;
            (menu.querySelector<HTMLElement>('[data-best-rate]') ?? menu).focus();
          }}
        >
          <SlotOptions
            setup={setup}
            catalog={catalog}
            ranked={best}
            goal={goal}
            onPick={(result) => {
              setOpen(false);
              choose(result);
            }}
          />
        </PopoverContent>
      </Popover>
      {/* For a screen reader: the menu's rates arrive a moment after it opens. */}
      <p role="status" className="sr-only">
        {menuStatus}
      </p>
      {/* Room for two lines whenever it says anything, so the fields below don't move when "Comparing…" gives
          way to a result with Undo under it. */}
      <div
        role="status"
        className="mt-1 flex min-h-10 flex-wrap content-start gap-2 text-xs text-(--muted) empty:hidden"
      >
        {waiting ? SEARCHING : matching && feedback.message}
        {!waiting && matching && feedback.previous && (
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
  goal,
  catalog,
  ranked,
  onPick,
}: {
  setup: Setup;
  goal: Goal;
  catalog: Catalog;
  /** One winner per power type, or undefined while the search runs. */
  ranked: RankedSetup[] | undefined;
  onPick: (result?: RankedSetup) => void;
}) {
  // How many rates there will be, from a search small enough to run at once. The list holds that much room while
  // the full search runs, so the buttons under it stay where they are when the rates arrive.
  const [expected] = useState(() => ranked?.length ?? powerTypeCount(setup, catalog, goal));
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // The menu took the focus when it opened without its rates. Move on to the first rate, unless the hunter has
    // already moved somewhere else.
    const menu = first.current?.closest('[role="dialog"]');
    if (menu && document.activeElement === menu) first.current?.focus();
  }, [ranked]);
  const changeSlot = (slot: keyof Gear) => {
    if (slot === 'charm') {
      onPick(compareCharms(setup, catalog, [...catalog.charms.keys()], goal)[0]);
      return;
    }
    onPick(
      bestInSlot(setup, catalog, goal, {
        weapons: slot === 'weapon' ? [...catalog.weapons.keys()] : [setup.weapon],
        bases: slot === 'base' ? [...catalog.bases.keys()] : [setup.base],
        charms: [],
      })[0],
    );
  };
  return (
    <>
      {(ranked ? ranked.length : expected) > 0 && (
        <p className="px-2 py-1.5 text-sm text-muted-foreground">
          {goal.kind === 'mouse' ? 'Target chance per hunt' : 'Weapon and base, catch rate'}
        </p>
      )}
      {/* Each rate is a button 2.75rem tall. */}
      <div style={{ minHeight: `${expected * 2.75}rem` }}>
        {ranked ? (
          ranked.map((result, index) => (
            <Button
              ref={index === 0 ? first : undefined}
              data-best-rate
              variant="ghost"
              className="w-full justify-between px-2"
              key={result.trap.powerType}
              onClick={() => onPick(result)}
            >
              <PowerTypeName type={result.trap.powerType} />
              <span>{goal.kind === 'mouse' ? percent(score(result, goal), 2) : percent(result.catchRate * 100)}</span>
            </Button>
          ))
        ) : (
          <p className="px-2 py-1.5 text-sm text-muted-foreground">{SEARCHING}</p>
        )}
      </div>
      {ranked?.length === 0 && (
        <p className="px-2 py-1.5 text-sm text-muted-foreground">No matching weapon and base.</p>
      )}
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
