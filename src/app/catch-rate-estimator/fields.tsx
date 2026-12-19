'use client';

/** The form pieces the catch rate estimator and Best Setup share. */

import events from '@/data/generated/environments-events.json';
import regions from '@/data/locations.json';
import { LOCATION_ALIASES } from '@/lib/event-locations';
import { Link } from '@/components/site-link';
import { PowerTypeName } from '@/components/power-type';
import controls from '@/components/field-guide/controls.module.css';
import clsx from 'clsx';
import React, { useEffect, useId, useMemo, useState } from 'react';
import { formatNumber } from '@/utils';

import { ItemPicker, type PickerOption } from '@/components/item-picker';
import { itemAbbreviations } from '@/lib/item-abbreviations';
import { loadCatchRateData } from '@/lib/client-index';
import { buildCatalog, type Catalog } from '@/lib/catch-rate/data';
import type { Extras, Setup } from '@/lib/catch-rate/engine';
import {
  applyChanges,
  cheeseChoices,
  cheeseType,
  pickerStage,
  specialCharmsFor,
  stagesFor,
} from '@/lib/catch-rate/options';
import { GOLEM_GUARDIAN, ISLE_IDOL, PRESTIGE_BASES } from '@/lib/catch-rate/special';
import { GameImage } from '@/components/game-image';
import { StatIcon, type Stat } from '@/components/trap-stat';
import { itemImageUrl, locationImageUrl, mouseImageUrl } from '@/lib/image-urls';
import { powerTypeLabel } from '@/lib/power-types';

export const cardClasses =
  // min-w-0: a fieldset otherwise never shrinks below its widest line, and pushes off a phone's screen.
  'min-w-0 rounded-2xl bg-white p-4 shadow-xs ring-1 ring-zinc-200 sm:p-5 dark:bg-zinc-900 dark:ring-zinc-800';
export const labelClasses = 'flex flex-col gap-1.5 text-sm font-medium text-zinc-950 dark:text-white';
export const hintClasses = 'text-xs font-normal text-zinc-600 dark:text-zinc-400';
export const fieldClasses =
  // min-h: the same height as the calculators' selects and pickers (see selectClasses).
  'min-h-11.5 w-full rounded-xl border border-zinc-950/45 bg-white px-3 py-2.5 text-base/6 text-zinc-950 shadow-xs placeholder:text-zinc-500 hover:border-zinc-950/60 focus:border-pink-500 focus:outline-hidden focus:ring-2 focus:ring-pink-500 sm:min-h-10.5 sm:py-2 sm:text-sm/6 dark:border-white/35 dark:bg-white/5 dark:text-white dark:placeholder:text-zinc-400 dark:scheme-dark dark:hover:border-white/45';

/** The catch rate data, loaded once the page is in the browser. */
export function useCatchRateCatalog(): { catalog: Catalog | null; failed: boolean } {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    loadCatchRateData()
      .then((raw) => {
        if (current) setCatalog(buildCatalog(raw));
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, []);
  return { catalog, failed };
}

export function CatalogStatus({ failed }: { failed: boolean }) {
  return failed ? (
    <p role="alert" className={cardClasses}>
      The catch rate data didn't load. Check your connection and reload the page.
    </p>
  ) : (
    <div
      role="status"
      aria-label="Loading"
      className="h-96 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800/60"
    />
  );
}

/** Weapons, bases and charms as picker options, with the game's art. */
export function useItemOptions(catalog: Catalog, setup: Setup) {
  const specialCharms = useMemo(
    () => specialCharmsFor(catalog, setup.location, setup.stage, setup.cheese),
    [catalog, setup.location, setup.stage, setup.cheese],
  );
  const weapons = useMemo<PickerOption[]>(
    () =>
      [...catalog.weapons.values()].map((item) => ({
        value: item.type,
        name: item.name,
        image: itemImageUrl(item.type),
        aliases: itemAbbreviations(item.type, item.name).terms.join(' '),
        hint: item.powerType ? <PowerTypeName type={item.powerType} size={16} /> : undefined,
      })),
    [catalog],
  );
  const bases = useMemo<PickerOption[]>(
    () =>
      [...catalog.bases.values()].map((item) => ({
        value: item.type,
        name: item.name,
        image: itemImageUrl(item.type),
        aliases: itemAbbreviations(item.type, item.name).terms.join(' '),
      })),
    [catalog],
  );
  const charms = useMemo<PickerOption[]>(
    () =>
      [...catalog.charms.values()].map((item) => ({
        value: item.type,
        name: item.name,
        image: itemImageUrl(item.type),
        aliases: itemAbbreviations(item.type, item.name).terms.join(' '),
        hint: specialCharms.has(item.type) ? 'Own attraction data' : undefined,
      })),
    [catalog, specialCharms],
  );
  return { weapons, bases, charms };
}

// Follow the locations directory, keeping twisted areas beside their regular counterparts.
const places = new Map(
  regions
    .flatMap((region) => region.locations.map((place) => ({ name: place.name, group: region.name })))
    .map(({ name, group }, index) => [name, { group, index }]),
);

function placeImage({ id, name }: { id: string; name: string }) {
  if (events.some((e) => e.id === id)) return '/images/locations/events/' + id + '.jpg';
  return locationImageUrl(LOCATION_ALIASES[name]?.toLowerCase().replaceAll(' ', '-') ?? id);
}

// Stages aren't game items. Use a common mouse from the largest sample for each stage.
function stageOptions(catalog: Catalog, location: string) {
  const samples = new Map<string, Catalog['populations'][number]>();
  for (const pop of catalog.populations) {
    if (pop.location !== location) continue;
    const key = pickerStage(pop.stage);
    if (pop.sample > (samples.get(key)?.sample ?? -1)) samples.set(key, pop);
  }
  const used = new Set<string>();
  return stagesFor(catalog, location).map((value) => {
    const mice = samples.get(value)?.mice.toSorted((a, b) => b.rate - a.rate) ?? [];
    const mouse = mice.find((m) => !used.has(m.type)) ?? mice[0];
    if (mouse) used.add(mouse.type);
    return { value, name: value === '-' ? 'Any stage' : value, image: mouse && mouseImageUrl(mouse.type) };
  });
}

export function typeOption(value: string) {
  return { value, name: powerTypeLabel(value), image: '/images/power-types/' + value + '.png' };
}

/** Location, stage and cheese, kept valid as each changes. */
export function WhereFields({
  catalog,
  setup,
  onChange,
}: {
  catalog: Catalog;
  setup: Setup;
  onChange: (setup: Setup) => void;
}) {
  const selected = catalog.locationName.get(setup.location);
  const parent = selected && LOCATION_ALIASES[selected];
  const event = events.find((area) => area.id === setup.location);
  const locations = useMemo(
    () =>
      catalog.locations
        .map((place) => {
          const parent = LOCATION_ALIASES[place.name];
          const area = places.get(parent ?? place.name);
          return {
            value: place.id,
            name: place.name,
            group: area?.group ?? 'Events',
            order: (area?.index ?? places.size) + (parent ? 0.5 : 0),
            image: placeImage(place),
            aliases: place.name.includes('SUPER|brie+') ? 'SB factory' : undefined,
          };
        })
        .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name)),
    [catalog],
  );
  const stages = useMemo(
    () => (setup.location ? stageOptions(catalog, setup.location) : []),
    [catalog, setup.location],
  );
  const cheeses = useMemo(
    () =>
      cheeseChoices(catalog, setup.location, setup.stage).map((choice) => ({
        ...choice,
        image: itemImageUrl(choice.value),
        aliases: choice.name.replace('SUPER|brie+', 'SB'),
      })),
    [catalog, setup.location, setup.stage],
  );
  const choose = (changes: Partial<Setup>) => onChange(applyChanges(catalog, setup, changes));

  return (
    <fieldset className={clsx(cardClasses, 'space-y-4')}>
      <legend className="sr-only">Where you're hunting</legend>
      <ItemPicker
        label="Location"
        options={locations}
        value={setup.location}
        onChange={(location) => choose({ location })}
        placeholder="Pick a location"
      />
      {parent && (
        <p className={hintClasses}>
          {selected} is the twisted version of{' '}
          <Link className="source-link" href={'/locations/' + parent.toLowerCase().replaceAll(' ', '-')}>
            {parent}
          </Link>
          .
        </p>
      )}
      {event && <p className={hintClasses}>{event.name} is an event location. Records include past events.</p>}

      {stages.length > 1 && (
        <ItemPicker
          required
          label="Stage"
          options={stages}
          value={setup.stage}
          onChange={(stage) => choose({ stage })}
        />
      )}
      {setup.location && (
        <ItemPicker
          required
          label="Cheese"
          options={cheeses}
          value={cheeseType(setup)}
          onChange={(value) => {
            const selected = cheeses.find((option) => option.value === value);
            if (selected) choose({ cheese: selected.cheese, empowered: selected.empowered });
          }}
        />
      )}
    </fieldset>
  );
}

export function Toggle({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex min-h-6 cursor-pointer items-center gap-2 text-sm text-zinc-800 dark:text-zinc-200">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="size-4 rounded border-zinc-300 text-pink-600 focus:ring-pink-500 dark:border-zinc-600"
      />
      <span>{children}</span>
    </label>
  );
}

export function NumberField({
  label,
  stat,
  hint,
  placeholder,
  value,
  onChange,
  min,
  max,
}: {
  label: string;
  stat?: Stat;
  hint?: string;
  placeholder?: string;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  min: number;
  max: number;
}) {
  // What's being typed, kept apart from the number while the field has focus. Without it an emptied field refills
  // with its default under the cursor, and a number over the maximum is rewritten before it's finished.
  const [typing, setTyping] = useState<string | null>(null);
  // The number is held to the range as it's typed; say so rather than change it without a word.
  const typed = typing === null || typing === '' ? undefined : Number(typing);
  const outOfRange = typed !== undefined && Number.isFinite(typed) && (typed < min || typed > max);
  const messageId = useId();
  return (
    <label className={labelClasses}>
      <span>
        {stat && <StatIcon stat={stat} />} {label} {hint && <span className={hintClasses}>({hint})</span>}
      </span>
      <input
        type="number"
        placeholder={placeholder}
        // A decimal keypad on a phone. Fields that take a negative leave it to the browser, whose number keyboard
        // has a minus sign.
        inputMode={min < 0 ? undefined : 'decimal'}
        min={min}
        max={max}
        className={fieldClasses}
        aria-invalid={outOfRange || undefined}
        aria-describedby={outOfRange ? messageId : undefined}
        value={typing ?? value ?? ''}
        onChange={(event) => {
          setTyping(event.target.value);
          const number = event.target.value === '' ? undefined : Number(event.target.value);
          onChange(number === undefined || !Number.isFinite(number) ? undefined : Math.min(max, Math.max(min, number)));
        }}
        onBlur={() => setTyping(null)}
      />
      {outOfRange && (
        <span id={messageId} className="text-xs font-normal text-rose-700 dark:text-rose-400">
          Enter a number from {formatNumber(min)} to {formatNumber(max)}.
        </span>
      )}
    </label>
  );
}

export function LevelSelect({
  label,
  value,
  max,
  onChange,
  names,
}: {
  label: string;
  value: number | undefined;
  max: number;
  onChange: (value: number) => void;
  /** What the game calls each level, shown after it: "Level 2 (Silver Ballista)". */
  names?: Record<number, { name: string }>;
}) {
  return (
    <label className={labelClasses}>
      {label}
      <select className={fieldClasses} value={value ?? 0} onChange={(event) => onChange(Number(event.target.value))}>
        {Array.from({ length: max + 1 }, (_, level) => (
          <option value={level} key={level}>
            {level ? 'Level ' + level + (names?.[level] ? ` (${names[level].name})` : '') : 'None'}
          </option>
        ))}
      </select>
    </label>
  );
}

/** The location and item states that change the numbers, shown only when they apply. */
export function ExtrasCard({
  setup,
  onExtra,
  items,
}: {
  setup: Setup;
  onExtra: <K extends keyof Extras>(key: K, value: Extras[K]) => void;
  /** For Best Setup: the weapons and bases being tried, in place of the setup's own. */
  items?: { weapons: Set<string>; bases: Set<string> };
}) {
  const { location, stage, extras } = setup;
  const hasWeapon = (type: string) => (items ? items.weapons.has(type) : setup.weapon === type);
  const hasBase = (type: string) => (items ? items.bases.has(type) : setup.base === type);
  const fields: React.ReactNode[] = [];

  if (!setup.manual && location === 'rift_furoma') {
    fields.push(
      <LevelSelect
        key="battery"
        label="Battery"
        value={extras.battery}
        max={10}
        onChange={(v) => onExtra('battery', v)}
      />,
    );
  }
  if (location === 'fort_rox') {
    fields.push(
      <div key="fort" className="grid grid-cols-2 gap-3">
        <LevelSelect label="Ballista" value={extras.ballista} max={3} onChange={(v) => onExtra('ballista', v)} />
        <LevelSelect label="Cannon" value={extras.cannon} max={3} onChange={(v) => onExtra('cannon', v)} />
      </div>,
    );
    if (stage === 'Heart of the Meteor') {
      fields.push(
        <NumberField
          key="meteor"
          label="Meteor width"
          hint="%"
          value={extras.meteorWidth ?? 100}
          min={0}
          max={100}
          onChange={(v) => onExtra('meteorWidth', v)}
        />,
      );
    }
  }
  if (!setup.manual && location === 'zugzwang_tower') {
    fields.push(
      <NumberField
        key="amp"
        label="Amplifier"
        hint="0–175%"
        value={extras.amplifier ?? 100}
        min={0}
        max={175}
        onChange={(v) => onExtra('amplifier', v)}
      />,
    );
  }
  if (location === 'sand_crypts') {
    fields.push(
      <NumberField
        key="salt"
        label="Salt"
        hint="0–50"
        value={extras.salt ?? 0}
        min={0}
        max={50}
        onChange={(v) => onExtra('salt', v)}
      />,
    );
  }
  if (location === 'ancient_city') {
    fields.push(
      <Toggle key="boss" checked={Boolean(extras.zokorBossDefeated)} onChange={(v) => onExtra('zokorBossDefeated', v)}>
        District boss defeated <span className={hintClasses}>(Forgotten power is twice as effective)</span>
      </Toggle>,
    );
    if (stage.startsWith('Lair')) {
      fields.push(
        <NumberField
          key="width"
          label="Retired Minotaur width"
          hint="%"
          value={extras.zokorWidth ?? 100}
          min={0}
          max={100}
          onChange={(v) => onExtra('zokorWidth', v)}
        />,
      );
    }
  }
  if (location === 'desert_warpath' && (stage === 'Wave 4' || stage === 'Portal')) {
    fields.push(
      <Toggle key="guards" checked={Boolean(extras.warpathGuards)} onChange={(v) => onExtra('warpathGuards', v)}>
        Guards still standing <span className={hintClasses}>(the boss can't be caught yet)</span>
      </Toggle>,
    );
  }
  if (location === 'rift_bristle_woods' && stage.startsWith('Acolyte')) {
    fields.push(
      <Toggle key="sand" checked={Boolean(extras.acolyteSand)} onChange={(v) => onExtra('acolyteSand', v)}>
        The Acolyte still has sand
      </Toggle>,
    );
  }
  if ([...PRESTIGE_BASES].some(hasBase)) {
    fields.push(
      <NumberField
        key="umbra"
        label="Highest Umbra floor"
        hint="Prestige or Hailstone Singularity Base"
        value={extras.umbraFloor}
        min={0}
        max={200}
        onChange={(v) => onExtra('umbraFloor', v)}
      />,
    );
  }
  if (hasWeapon(GOLEM_GUARDIAN)) {
    fields.push(
      <div key="golem" className="grid grid-cols-2 gap-3">
        <ItemPicker
          required
          label="Golem Guardian skin"
          value={extras.golemType ?? 'arcane'}
          options={['arcane', 'forgotten', 'hydro', 'physical', 'tactical'].map(typeOption)}
          onChange={(v) => onExtra('golemType', v)}
        />
        <NumberField
          label="Golem Guardian charge"
          hint="%"
          value={extras.golemCharge ?? 100}
          min={0}
          max={100}
          onChange={(v) => onExtra('golemCharge', v)}
        />
      </div>,
    );
  }
  if (hasWeapon(ISLE_IDOL)) {
    fields.push(
      <ItemPicker
        key="idol"
        required
        label="Isle Idol skin"
        value={extras.isleIdolSkin ?? ''}
        onChange={(v) => onExtra('isleIdolSkin', v)}
        options={[
          { value: '', name: 'No skin', image: itemImageUrl(ISLE_IDOL) },
          { ...typeOption('hydro'), value: 'hydroplane', name: 'Hydroplane' },
          { ...typeOption('tactical'), value: 'stakeshooter', name: 'Stakeshooter' },
        ]}
      />,
    );
  }
  if (hasBase('denture_base') || hasBase('upgraded_denture_base')) {
    fields.push(
      <Toggle key="teeth" checked={Boolean(extras.dentureToothless)} onChange={(v) => onExtra('dentureToothless', v)}>
        Denture Base is toothless <span className={hintClasses}>(out of charge)</span>
      </Toggle>,
    );
  }
  if (hasWeapon('chrono_gwh_weapon')) {
    fields.push(
      <NumberField
        key="acolytes"
        label="Acolytes caught"
        hint="Father Winter's Timepiece: 2,000 power each"
        value={extras.acolyteCatches}
        min={0}
        max={99}
        onChange={(v) => onExtra('acolyteCatches', v)}
      />,
    );
  }
  if (fields.length === 0) return null;
  return (
    <fieldset className={clsx(cardClasses, 'space-y-4')}>
      <legend className="sr-only">Location and item details</legend>
      {fields}
    </fieldset>
  );
}

export function EditSetup({ catalog, setup }: { catalog: Catalog; setup: Setup }) {
  const place = catalog.locations.find((entry) => entry.id === setup.location);
  if (!place) return null;
  return (
    <div className="mb-4 flex items-center justify-between gap-3 text-sm lg:hidden">
      <span className="flex items-center gap-2 font-semibold">
        <GameImage key={place.id} src={placeImage(place)} width={32} height={32} className="rounded-md" />
        {place.name}
        {setup.stage && setup.stage !== '-' ? ', ' + setup.stage : ''}
      </span>
      <a href="#setup" className="shrink-0 font-semibold text-(--plum) underline underline-offset-4">
        Edit setup
      </a>
    </div>
  );
}

/**
 * On a phone the results sit under a long form. This rides at the bottom of the screen while the form is in view
 * and jumps down to them.
 */
export function JumpToResults({ target, label }: { target: string; label?: string }) {
  return (
    <div className="sticky bottom-3 z-10 flex justify-center lg:hidden">
      <a href={`#${target}`} className={controls.cta}>
        {label && <span>{label} · </span>}See results
        <span aria-hidden="true">↓</span>
      </a>
    </div>
  );
}

/** What to try when a location, stage and cheese have no mice to show. */
export function NoDataHint({ cheese, charmsWithData }: { cheese: string; charmsWithData: string[] }) {
  if (charmsWithData.length === 0) return <>Try another cheese or stage.</>;
  const list = new Intl.ListFormat('en', { type: 'disjunction' }).format(charmsWithData.slice(0, 4));
  return (
    <>
      {cheese} only has attraction data here with a charm. Pick {list}
      {charmsWithData.length > 4 ? ', or another marked "Own attraction data",' : ''} under Charm, or try another
      cheese.
    </>
  );
}

export const startOverClasses =
  'text-sm font-medium text-zinc-600 underline decoration-zinc-300 underline-offset-2 hover:text-zinc-950 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500 dark:text-zinc-400 dark:decoration-zinc-600 dark:hover:text-white';
