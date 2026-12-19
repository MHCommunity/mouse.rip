'use client';

import { useEffect, useRef, useState } from 'react';

import { CopyPlanLink } from './copy-plan-link';

const linkClasses =
  'text-sm font-medium text-zinc-600 underline decoration-zinc-300 underline-offset-2 hover:text-zinc-950 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500 dark:text-zinc-400 dark:decoration-zinc-600 dark:hover:text-white';

/**
 * A form's "Start over", with a way back. Clearing a form is one click and can't be seen coming, so what was entered
 * is kept until something new is typed, and "Undo" puts it back.
 *
 * `plan`, when given, adds "Copy setup link" beside it (see CopyPlanLink).
 */
export function StartOver<T>({
  value,
  empty,
  onClear,
  onRestore,
  plan,
  className,
}: {
  /** What's entered now, in whatever shape `onRestore` takes back. */
  value: T;
  /** Nothing is entered, so there is nothing to start over from. */
  empty: boolean;
  onClear: () => void;
  onRestore: (value: T) => void;
  plan?: unknown;
  className?: string;
}) {
  const [cleared, setCleared] = useState<{ value: T }>();
  // Once something new is entered, the cleared entries are no longer on offer.
  if (cleared && !empty) setCleared(undefined);

  // Each button is removed when it's pressed, and keyboard focus is removed with it. Focus moves to the button that
  // replaces it, unless the form put focus somewhere itself in `onClear`, such as on its first field.
  const undoButton = useRef<HTMLButtonElement>(null);
  const startOverButton = useRef<HTMLButtonElement>(null);
  const pressed = useRef(false);
  useEffect(() => {
    if (!pressed.current) return;
    pressed.current = false;
    if (document.activeElement && document.activeElement !== document.body) return;
    (undoButton.current ?? startOverButton.current)?.focus();
  });

  if (empty) {
    if (!cleared) return null;
    return (
      <p role="status" className={`text-sm text-zinc-600 dark:text-zinc-400 ${className ?? ''}`}>
        Cleared.{' '}
        <button
          ref={undoButton}
          type="button"
          className={linkClasses}
          onClick={() => {
            pressed.current = true;
            onRestore(cleared.value);
            setCleared(undefined);
          }}
        >
          Undo
        </button>
      </p>
    );
  }
  return (
    <div className={`flex flex-wrap items-center gap-x-5 gap-y-2 ${className ?? ''}`}>
      {plan !== undefined && <CopyPlanLink plan={plan} />}
      <button
        ref={startOverButton}
        type="button"
        className={linkClasses}
        onClick={() => {
          pressed.current = true;
          setCleared({ value });
          onClear();
        }}
      >
        Start over
      </button>
    </div>
  );
}
