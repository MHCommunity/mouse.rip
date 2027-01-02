'use client';

import { cn } from '@/lib/utils';
import { fieldClasses } from '@/components/ui/input';
import * as Headless from '@headlessui/react';
import { CheckIcon, ChevronUpDownIcon, XMarkIcon } from '@heroicons/react/16/solid';
import clsx from 'clsx';
import React, { useMemo, useRef, useState } from 'react';

import { compactSearchText } from '@/lib/normalize-search-text';
import theme from './field-guide/theme.module.css';
import { GameImage } from '@/components/game-image';

export interface PickerOption {
  value: string;
  name: string;
  image?: string;
  aliases?: string | string[];
  /** Grouped lists have a heading above each set of related options. */
  group?: string;
  /** A short note beside the name, such as a power type. */
  hint?: React.ReactNode;
}

// Rank exact names and abbreviations before substring hits, before the list is capped.
function matchingOptions(options: PickerOption[], needle: string) {
  if (!needle) return options;
  const names: PickerOption[] = [];
  const aliases: PickerOption[] = [];
  const partial: PickerOption[] = [];
  for (const option of options) {
    const name = compactSearchText(option.name);
    const terms = (Array.isArray(option.aliases) ? option.aliases : [option.aliases ?? '']).map(compactSearchText);
    if (name === needle) names.push(option);
    else if (terms.includes(needle)) aliases.push(option);
    else if (
      name.includes(needle) ||
      terms.some((term) => term.includes(needle)) ||
      (option.group && compactSearchText(option.group).includes(needle))
    )
      partial.push(option);
  }
  return [...names, ...aliases.sort((a, b) => a.name.localeCompare(b.name)), ...partial];
}

/** A label mid-sentence: "Clear charm to drain the Absolute Acolyte" keeps the mouse's capitals. */
const lowerFirst = (label: string) => label.charAt(0).toLowerCase() + label.slice(1);

/** Shown in the list before anything is typed; more than this and the list asks for a search instead. */
const LIST_LIMIT = 80;

/**
 * The clear and show-options buttons inside the field. On a touch screen each is 44px square, the field's full height,
 * so the two can sit side by side without one's touch area covering the other.
 */
const iconButtonClasses =
  'grid size-[min(2rem,44px)] place-items-center rounded-(--radius-control) text-muted-foreground enabled:hover:bg-accent enabled:hover:text-accent-foreground disabled:opacity-60 pointer-coarse:size-[44px]';

/**
 * The value of a row that only says something ("Loading…", "12 more"). Headless UI compares values by their
 * `value`, so a row holding null equals "nothing picked": on an empty picker it became the selected and active
 * option, the list opened scrolled down to it, and Enter picked nothing. No real option has this value.
 */
const HINT_ROW: PickerOption = { value: '\u0000hint', name: '' };

/**
 * Pick one item from a long list by typing part of its name, with the game's art beside each.
 * Built on Headless UI's Combobox, so it works with a keyboard and screen readers.
 */
export function ItemPicker({
  label,
  powerType,
  options,
  value,
  onChange,
  placeholder = 'Type to search',
  clearable = false,
  clearLabel = 'None',
  onUse,
  loading = false,
  failed = false,
  required = false,
  disabled = false,
  hideLabel = false,
  inlineLabel = false,
  optionsStyle,
  maxOptions,
}: {
  label: string;
  powerType?: string;
  options: PickerOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Offer a way back to nothing picked, such as no charm. */
  clearable?: boolean;
  clearLabel?: string;
  /** For a list that loads on first use: called when the field is focused or typed in. */
  onUse?: () => void;
  /** The options are still on their way. */
  loading?: boolean;
  /** The options didn't arrive. */
  failed?: boolean;
  required?: boolean;
  disabled?: boolean;
  hideLabel?: boolean;
  inlineLabel?: boolean;
  /** Carry a local theme into the portalled list. */
  optionsStyle?: React.CSSProperties;
  /** Cap large grouped indexes as well as ungrouped lists. */
  maxOptions?: number;
}) {
  const [query, setQuery] = useState('');
  const showAllRef = useRef<HTMLButtonElement>(null);
  // Whether the hunter has typed or moved through the list since the field took focus.
  const choosing = useRef(false);
  const selected = options.find((option) => option.value === value) ?? null;

  const { filtered, hidden, groups } = useMemo(() => {
    const matches = matchingOptions(options, compactSearchText(query));
    const limit = maxOptions ?? (options[0]?.group ? matches.length : LIST_LIMIT);
    const filtered = matches.slice(0, limit);
    // A plain loop: Safari before 17.4 has no Map.groupBy.
    const groups = new Map<string | undefined, PickerOption[]>();
    for (const option of filtered) {
      const group = groups.get(option.group);
      if (group) group.push(option);
      else groups.set(option.group, [option]);
    }
    return { filtered, hidden: matches.length - filtered.length, groups };
  }, [options, query, maxOptions]);

  return (
    <Headless.Field
      disabled={disabled}
      className={clsx('min-w-0 gap-1.5', inlineLabel ? 'flex flex-wrap items-center [&>label]:w-20' : 'flex flex-col')}
    >
      <Headless.Label
        className={
          hideLabel ? 'sr-only' : 'flex items-center gap-1.5 text-sm font-medium text-zinc-950 dark:text-white'
        }
      >
        {powerType && <GameImage src={`/images/power-types/${powerType}.png`} width={18} height={18} />}
        {label}
      </Headless.Label>
      <Headless.Combobox
        value={selected}
        onChange={(option: PickerOption | null) => {
          if (option?.value === HINT_ROW.value) return;
          if (option || !required) onChange(option?.value ?? '');
          setQuery('');
        }}
        onClose={() => setQuery('')}
        by="value"
        immediate
      >
        <div
          className={clsx('relative min-w-0', inlineLabel && 'flex-[1_1_9rem]')}
          onKeyDownCapture={(event) => {
            // The list opens when the field takes focus, with its first option ready to pick, and Tab picks it.
            // Someone tabbing past the field hasn't chosen anything, so Tab only moves on.
            if (event.key === 'Tab' && !choosing.current) event.stopPropagation();
            else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') choosing.current = true;
          }}
        >
          {selected?.image && (
            <GameImage
              src={selected.image}
              width={24}
              height={24}
              className="pointer-events-none absolute top-1/2 left-[10px] size-[24px] -translate-y-1/2 rounded object-contain"
            />
          )}
          <Headless.ComboboxInput
            className={cn(
              fieldClasses,
              'truncate',
              clearable && selected
                ? 'pr-[min(4.25rem,96px)] pointer-coarse:pr-[96px]'
                : 'pr-[min(2.25rem,52px)] pointer-coarse:pr-[52px]',
              selected?.image ? 'pl-[40px]' : 'pl-3',
            )}
            title={selected?.name}
            displayValue={(option: PickerOption | null) => option?.name ?? ''}
            onChange={(event) => {
              setQuery(event.target.value);
              choosing.current = true;
              onUse?.();
            }}
            placeholder={placeholder}
            autoComplete="off"
            onFocus={(event) => {
              // The field holds the picked item's name, so select it: typing then replaces it instead of adding to
              // the end. Deferred, because a click puts the cursor down after the focus event and would undo it.
              const input = event.target;
              choosing.current = false;
              requestAnimationFrame(() => {
                if (document.activeElement === input) input.select();
              });
              onUse?.();
            }}
          />
          <div className="absolute inset-y-0 right-1 flex items-center">
            {clearable && selected && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  // This button goes once there's nothing to clear. The "show all" button stays, and unlike the
                  // field it doesn't open the list when focused.
                  showAllRef.current?.focus();
                }}
                className={iconButtonClasses}
              >
                <XMarkIcon className="size-4" aria-hidden="true" />
                <span className="sr-only">Clear {lowerFirst(label)}</span>
              </button>
            )}
            <Headless.ComboboxButton ref={showAllRef} className={iconButtonClasses}>
              <ChevronUpDownIcon className="size-4" aria-hidden="true" />
              <span className="sr-only">Show options for {lowerFirst(label)}</span>
            </Headless.ComboboxButton>
          </div>
        </div>
        <span className="sr-only" role="status">
          {loading ? 'Loading…' : failed ? 'The list didn’t load.' : query && !filtered.length ? 'No matches' : ''}
        </span>
        <Headless.ComboboxOptions
          anchor="bottom start"
          style={optionsStyle}
          // Leaves the rest of the page reachable by screen readers while the list is open. Focus returns to this
          // field a moment after an option is clicked, which the browser tests wait for (picked() in e2e/fixtures.ts).
          modal={false}
          transition
          className={clsx(
            theme.picker,
            '@container z-50 mt-1 max-h-80 w-(--input-width) max-w-[calc(100vw-16px)] min-w-[min(16rem,calc(100vw-16px))] overflow-y-auto p-1 wrap-anywhere transition duration-100 ease-out empty:invisible data-closed:opacity-0',
          )}
        >
          {clearable && !query && (
            <Headless.ComboboxOption
              value={null}
              className="flex cursor-default items-center gap-2 rounded-(--radius-control) px-2.5 py-2 text-sm select-none"
            >
              {clearLabel}
            </Headless.ComboboxOption>
          )}
          {loading && options.length === 0 && (
            <Headless.ComboboxOption
              value={HINT_ROW}
              disabled
              className="px-2.5 py-1.5 text-sm text-zinc-600 dark:text-zinc-400"
            >
              Loading…
            </Headless.ComboboxOption>
          )}
          {Array.from(groups, ([group, items]) => {
            const choices = items.map((option) => (
              <Headless.ComboboxOption
                key={option.value}
                value={option}
                className="group flex cursor-default items-center gap-2.5 rounded-(--radius-control) px-2.5 py-2 text-sm select-none @max-[15rem]:flex-wrap @max-[15rem]:gap-1"
              >
                {option.image ? (
                  <GameImage
                    src={option.image}
                    width={24}
                    height={24}
                    className="size-6 shrink-0 rounded object-contain @max-[15rem]:hidden"
                  />
                ) : null}
                <span className="min-w-0 flex-1 wrap-anywhere">{option.name}</span>
                {option.hint && (
                  <span className="shrink-0 text-xs text-zinc-600 @max-[15rem]:basis-full dark:text-zinc-400">
                    {option.hint}
                  </span>
                )}
                <CheckIcon
                  className="invisible size-4 shrink-0 group-data-selected:visible @max-[15rem]:hidden @max-[15rem]:group-data-selected:block"
                  aria-hidden="true"
                />
              </Headless.ComboboxOption>
            ));
            return group ? (
              <div key={group} role="group" aria-label={group}>
                <div aria-hidden="true" className="bg-(--wash) px-2.5 py-1.5 text-xs font-semibold text-(--plum)">
                  {group}
                </div>
                {choices}
              </div>
            ) : (
              choices
            );
          })}
          {failed && options.length === 0 && (
            <Headless.ComboboxOption
              value={HINT_ROW}
              disabled
              className="px-2.5 py-1.5 text-sm text-zinc-600 dark:text-zinc-400"
            >
              The list didn’t load. Type to try again.
            </Headless.ComboboxOption>
          )}
          {filtered.length === 0 && query.trim() !== '' && options.length > 0 && (
            <Headless.ComboboxOption
              value={HINT_ROW}
              disabled
              className="px-2.5 py-2 text-sm text-zinc-600 dark:text-zinc-400"
            >
              Nothing matches "{query}".
            </Headless.ComboboxOption>
          )}
          {hidden > 0 && (
            <Headless.ComboboxOption
              value={HINT_ROW}
              disabled
              className="px-2.5 py-2 text-xs text-zinc-500 dark:text-zinc-400"
            >
              {hidden} more. Type part of a name to find them.
            </Headless.ComboboxOption>
          )}
        </Headless.ComboboxOptions>
      </Headless.Combobox>
    </Headless.Field>
  );
}
