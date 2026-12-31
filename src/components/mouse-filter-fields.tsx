'use client';

import React, { useId, useMemo, useState, type ReactNode } from 'react';

import { ItemPicker, type PickerOption } from '@/components/item-picker';
import { NativeSelect } from '@/components/ui/native-select';
import {
  EVENT_NONE,
  EVENT_ONLY,
  MOUSE_SORTS,
  type MouseSort,
  type MouseFilters,
  type MousePlace,
  type MouseRegion,
} from '@/lib/mice-filters';

export type PlaceFilters = Omit<MouseFilters, 'weakTo'>;

export interface FilterGroup {
  name: string;
  image?: string;
  /** The group's subgroups, in name order; empty when it has none. */
  subgroups: string[];
}

const labelClasses = 'text-sm font-medium text-zinc-950 dark:text-white';

/** A labelled select that lines up with the pickers in the filter grid. */
export function SelectField({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className={labelClasses}>
        {label}
      </label>
      <NativeSelect id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        {children}
      </NativeSelect>
    </div>
  );
}

/**
 * The location, region, group, subgroup, and event filters for a list of mice. Picking a location clears a region
 * it isn't in, and picking a region clears a location outside it, so the two can't leave the list empty between
 * them.
 */
export function MouseFilterFields({
  value,
  onChange,
  places,
  regions,
  groups,
  events,
  sort,
  children,
}: {
  value: PlaceFilters;
  onChange: (next: PlaceFilters) => void;
  places: MousePlace[];
  regions: MouseRegion[];
  groups: FilterGroup[];
  /** The events to offer; leave out to hide the event filter. */
  events?: string[];
  sort?: MouseSort;
  /** More fields at the end of the grid, such as a sort. */
  children?: ReactNode;
}) {
  const regionName = useMemo(() => new Map(regions.map((region) => [region.slug, region.name])), [regions]);
  const placeOptions = useMemo<PickerOption[]>(
    () =>
      places.map((place) => ({
        value: place.slug,
        name: place.name,
        group: regionName.get(place.region) ?? 'Event areas',
      })),
    [places, regionName],
  );
  const groupOptions = useMemo<PickerOption[]>(
    () => groups.map((group) => ({ value: group.name, name: group.name, image: group.image })),
    [groups],
  );
  const subgroups = groups.find((group) => group.name === value.group)?.subgroups ?? [];

  const set = (patch: Partial<PlaceFilters>) => onChange({ ...value, ...patch });
  const regionOf = (slug: string) => places.find((place) => place.slug === slug)?.region;

  // On phones, show the results first unless a shared link already selected a filter.
  const [expanded, setExpanded] = useState<boolean>();
  const selection = [
    places.find((place) => place.slug === value.location)?.name ?? regionName.get(value.region),
    value.subgroup || value.group,
    value.event === EVENT_ONLY ? 'Event mice only' : value.event === EVENT_NONE ? 'No event mice' : value.event,
    sort && sort !== 'name' && MOUSE_SORTS.find((option) => option.value === sort)?.label,
  ]
    .filter(Boolean)
    .join(', ');
  const open = expanded ?? Boolean(selection);
  return (
    <div>
      <button
        type="button"
        className="min-h-10 text-left text-sm font-medium text-(--plum) sm:hidden"
        aria-expanded={open}
        onClick={() => setExpanded(!open)}
      >
        {open ? 'Hide filters' : sort ? 'Filters and sort' : 'Location and group'}
        {!open && selection && <span className="ml-2 font-normal text-(--muted)">{selection}</span>}
      </button>
      <div
        className={`${open ? 'mt-2 grid' : 'hidden'} grid-cols-1 gap-3 sm:mt-0 sm:grid sm:grid-cols-2 lg:grid-cols-3`}
      >
        <ItemPicker
          label="Location"
          options={placeOptions}
          value={value.location}
          onChange={(location) => {
            const region = location ? regionOf(location) : undefined;
            set({ location, region: value.region && region !== value.region ? '' : value.region });
          }}
          placeholder="All locations"
          clearable
          clearLabel="All locations"
        />
        <SelectField
          label="Region"
          value={value.region}
          onChange={(region) =>
            set({
              region,
              location: region && value.location && regionOf(value.location) !== region ? '' : value.location,
            })
          }
        >
          <option value="">All regions</option>
          {regions.map((region) => (
            <option key={region.slug} value={region.slug}>
              {region.name}
            </option>
          ))}
        </SelectField>
        <ItemPicker
          label="Group"
          options={groupOptions}
          value={value.group}
          onChange={(group) => set({ group, subgroup: '' })}
          placeholder="All groups"
          clearable
          clearLabel="All groups"
        />
        {subgroups.length > 0 && (
          <SelectField label="Subgroup" value={value.subgroup} onChange={(subgroup) => set({ subgroup })}>
            <option value="">All subgroups</option>
            {subgroups.map((subgroup) => (
              <option key={subgroup} value={subgroup}>
                {subgroup}
              </option>
            ))}
          </SelectField>
        )}
        {events && (
          <SelectField label="Event" value={value.event} onChange={(event) => set({ event })}>
            <option value="">All mice</option>
            <option value={EVENT_ONLY}>Event mice only</option>
            <option value={EVENT_NONE}>No event mice</option>
            <optgroup label="One event">
              {events.map((event) => (
                <option key={event} value={event}>
                  {event}
                </option>
              ))}
            </optgroup>
          </SelectField>
        )}
        {children}
      </div>
    </div>
  );
}
