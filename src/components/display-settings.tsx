'use client';
import { useState } from 'react';
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import { Cog6ToothIcon } from '@heroicons/react/20/solid';
import { useNotes, changeNotes } from '@/lib/field-notes';

/** Site-wide settings, kept in this browser. */
export function DisplaySettings() {
  const notes = useNotes();
  // Storage can be full or blocked; the setting then lasts only as long as the tab.
  const [temporary, setTemporary] = useState(false);
  return (
    <Popover className="relative">
      <PopoverButton className="inline-flex items-center gap-1.5 py-0.5 text-zinc-600 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white">
        <Cog6ToothIcon className="size-4" aria-hidden="true" />
        Display settings
      </PopoverButton>
      <PopoverPanel
        // Above the button and in place: a portalled panel would sit outside the theme and lose its colours.
        className="absolute right-0 bottom-full z-30 mb-1.5 grid w-64 max-w-[85vw] gap-2 rounded-xl border border-(--line) bg-(--panel) p-4 text-sm text-(--ink) shadow-lg"
      >
        <label className="flex min-h-8 items-center gap-2">
          <input
            type="checkbox"
            className="accent-(--plum)"
            checked={notes.compact}
            onChange={() => setTemporary(!changeNotes((n) => ({ ...n, compact: !n.compact })))}
          />
          Compact view
        </label>
        <label className="flex min-h-8 items-center gap-2">
          <input
            type="checkbox"
            className="accent-(--plum)"
            checked={notes.remember}
            onChange={() => setTemporary(!changeNotes((n) => ({ ...n, remember: !n.remember, recent: [] })))}
          />
          Remember recent pages
        </label>
        <button
          type="button"
          className="min-h-8 text-left font-semibold text-(--plum) disabled:opacity-55"
          disabled={!notes.recent.length}
          onClick={() => changeNotes((n) => ({ ...n, recent: [] }))}
        >
          Clear recent pages
        </button>
        <p className="text-xs text-(--muted)">Saved setups and recent pages show when you open search.</p>
        {temporary && <p role="status">Only saved for this tab</p>}
      </PopoverPanel>
    </Popover>
  );
}
