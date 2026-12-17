'use client';

import Image from 'next/image';
import { Combobox, ComboboxInput, ComboboxOptions, ComboboxOption } from '@headlessui/react';
import { useMemo, useRef, useState } from 'react';
import { ArrowRightIcon, CheckIcon, MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/20/solid';
import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';
import controls from '@/components/field-guide/controls.module.css';
import { locationMapImageUrl, mouseImageUrl } from '@/lib/image-urls';
import { powerTypeLabel, POWER_TYPES, type PowerType } from '@/lib/power-types';
import { normalizeSearchText } from '@/lib/normalize-search-text';
import type { Mouse } from '@/types';
import styles from './luck-check.module.css';

type Resident = Pick<Mouse, 'id' | 'type' | 'name' | 'minlucks'>;
type Location = { id: string; name: string; ids: number[] };

function thresholds(mouse: Resident) {
  return POWER_TYPES.map((type) => ({ type, luck: mouse.minlucks?.[type] ?? 0 }))
    .filter((row) => row.luck > 0)
    .sort((a, b) => a.luck - b.luck);
}

function MouseLookup({
  mice,
  value,
  onSelect,
}: {
  mice: Resident[];
  value: Resident | null;
  onSelect: (mouse: Resident | null) => void;
}) {
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const index = useMemo(
    () =>
      mice.map((mouse) => ({
        mouse,
        name: normalizeSearchText(mouse.name.replace(/['’]/g, '')),
      })),
    [mice],
  );
  const needle = normalizeSearchText(query.replace(/['’]/g, ''));
  const terms = needle.split(' ');
  const matches = needle
    ? index
        .filter(({ name }) => terms.every((term) => name.includes(term)))
        .map(({ name, mouse }) => ({
          mouse,
          score: name === needle || name === needle + ' mouse' ? 0 : name.startsWith(needle) ? 1 : 2,
        }))
        .sort((a, b) => a.score - b.score)
    : query.trim()
      ? []
      : index;
  return (
    <div className={styles.lookup}>
      <Combobox
        value={value}
        by="id"
        onChange={(mouse: Resident | null) => onSelect(mouse)}
        onClose={() => setQuery('')}
      >
        <MagnifyingGlassIcon width={21} />
        <ComboboxInput
          ref={input}
          aria-label="Search for a mouse"
          placeholder="Search for a mouse…"
          autoComplete="off"
          displayValue={(mouse: Resident | null) => mouse?.name ?? ''}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setQuery(e.target.value)}
        />
        {value && (
          <button
            aria-label="Clear mouse"
            onClick={() => {
              onSelect(null);
              setQuery('');
              input.current?.focus();
            }}
          >
            <XMarkIcon width={21} />
          </button>
        )}
        <ComboboxOptions modal={false} className={styles.matches}>
          {!matches.length && (
            <ComboboxOption value={null} disabled>
              No matching mice. Try a shorter name.
            </ComboboxOption>
          )}
          {matches.slice(0, 10).map(({ mouse }) => {
            const first = thresholds(mouse)[0];
            return (
              <ComboboxOption key={mouse.id} value={mouse}>
                <GameImage src={mouseImageUrl(mouse.type, 'square')} width={38} height={38} />
                {mouse.name}
                {first && (
                  <span>
                    <small>From </small>
                    {first.luck} luck
                  </span>
                )}
              </ComboboxOption>
            );
          })}
          {matches.length > 10 && <p>Showing 10 of {matches.length}. Type more to narrow the list.</p>}
        </ComboboxOptions>
        <span className="sr-only" role="status">
          {query.trim() && !matches.length ? 'No results' : ''}
        </span>
      </Combobox>
    </div>
  );
}

function MouseResult({
  mouse,
  locations,
  luck,
  tryLuck,
}: {
  mouse: Resident;
  locations: Location[];
  luck: number;
  tryLuck: (value: number) => void;
}) {
  const levels = thresholds(mouse);
  const reached = levels.filter((row) => row.luck <= luck).map((row) => powerTypeLabel(row.type));
  const next = levels.find((row) => row.luck > luck);
  const places = locations.filter((place) => place.ids.includes(mouse.id));
  return (
    <section className={styles.results} aria-label="Mouse minlucks">
      <h2 aria-live="polite">{mouse.name}</h2>
      <p className={styles.note} aria-live="polite">
        {reached.length
          ? `At ${luck} luck, ${new Intl.ListFormat('en', { type: 'disjunction' }).format(reached)} guarantees a catch if attracted.`
          : next && `With ${powerTypeLabel(next.type)}, you need ${next.luck - luck} more luck to guarantee a catch.`}
      </p>
      <ul className={styles.powers}>
        {levels.map((row) => (
          <li key={row.type}>
            <Image src={`/images/power-types/${row.type}.png`} width={32} height={32} alt="" />
            <strong>{powerTypeLabel(row.type)}</strong>
            <b>{row.luck} luck</b>
            <span>
              {row.luck <= luck ? (
                <>
                  <CheckIcon width={18} /> Reached
                </>
              ) : (
                `Need ${row.luck - luck} more`
              )}
            </span>
          </li>
        ))}
      </ul>
      {levels.length < POWER_TYPES.length && (
        <p className={styles.note}>
          {levels.length ? 'Other power types have no recorded minluck.' : 'No minlucks recorded.'}
        </p>
      )}
      {next && (
        <button className={controls.cta} onClick={() => tryLuck(next.luck)}>
          Try {next.luck} luck <ArrowRightIcon width={17} />
        </button>
      )}
      {places.length > 0 && (
        <section>
          <h3>Where to hunt</h3>
          <ul>
            {places.map((place) => (
              <li key={place.id}>
                <Link href={`/locations/${place.id}`}>{place.name}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}

export function LuckCheck({ locations, mice }: { locations: Location[]; mice: Resident[] }) {
  const [selected, setSelected] = useState<Resident | null>(null);
  const [id, setId] = useState('living-garden');
  const [power, setPower] = useState<PowerType>('hydro');
  const [value, setValue] = useState('50');
  const location = locations.find((l) => l.id === id) ?? locations[0];
  const art = locationMapImageUrl(location.id);
  const ids = new Set(location.ids);
  const residents = mice.filter((m) => ids.has(m.id));
  const rows = residents
    .map((mouse) => ({ mouse, threshold: mouse.minlucks?.[power] ?? 0 }))
    .sort((a, b) => a.threshold - b.threshold || a.mouse.name.localeCompare(b.mouse.name));
  const luck = Number(value);
  const reached = rows.filter((r) => r.threshold > 0 && r.threshold <= luck);
  const pending = rows.filter((r) => r.threshold > luck);
  const unavailable = rows.filter((r) => r.threshold <= 0);
  const next = pending[0]?.threshold;
  const additions = pending.filter((r) => r.threshold === next);
  const names = additions.slice(0, 3).map((r) => r.mouse.name);
  if (additions.length > names.length) names.push(`${additions.length - names.length} more`);
  const visiblePending = Math.max(4, additions.length);
  const maximum = rows.at(-1)?.threshold ?? 0;
  const types = POWER_TYPES.filter((t) => residents.some((m) => (m.minlucks?.[t] ?? 0) > 0));
  const title = powerTypeLabel(power);

  function list(entries: typeof rows) {
    return (
      <ul>
        {entries.map(({ mouse, threshold }) => (
          <li key={mouse.id}>
            <GameImage src={mouseImageUrl(mouse.type, 'square')} width={52} height={52} />
            <Link href={`/mice/${mouse.type.replaceAll('_', '-')}`}>{mouse.name}</Link>
            {threshold > 0 && (
              <span>
                {threshold <= luck && <CheckIcon width={19} />} {threshold} luck
              </span>
            )}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <>
      <div className={styles.heading}>
        <div>
          <h1>Minlucks</h1>
          <p className={styles.intro}>Find the luck you need to guarantee a catch once a mouse takes the bait.</p>
        </div>
        <MouseLookup mice={mice} value={selected} onSelect={setSelected} />
      </div>
      <div className={styles.spread}>
        <div className={styles.settings} data-mouse={selected ? true : undefined}>
          {selected ? (
            <GameImage
              key={selected.id}
              className={styles.portrait}
              src={mouseImageUrl(selected.type, 'large')}
              width={240}
              height={240}
            />
          ) : (
            art && <Image src={art} width={750} height={275} alt="" loading="eager" />
          )}
          <div>
            {selected ? (
              <button className={styles.back} onClick={() => setSelected(null)}>
                Back to {location.name}
              </button>
            ) : (
              <>
                <label>
                  Location
                  <select value={location.id} onChange={(e) => setId(e.target.value)}>
                    {locations.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Power type
                  <select value={power} onChange={(e) => setPower(e.target.value as PowerType)}>
                    {POWER_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {powerTypeLabel(t)}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
            <label className={styles.number}>
              <Image src="/images/stats/luck.png" width={26} height={26} alt="" />
              Trap luck
              <input
                inputMode="numeric"
                value={value}
                onBlur={() => setValue(String(luck))}
                onChange={(e) => setValue(e.target.value.replace(/\D/g, '').slice(0, 4))}
              />
            </label>
            <input
              type="range"
              aria-label="Adjust trap luck"
              min={0}
              max={Math.max(selected ? (thresholds(selected).at(-1)?.luck ?? 0) : maximum, 100, luck)}
              value={luck}
              onChange={(e) => setValue(e.target.value)}
            />
            {selected ? (
              <Link href={`/mice/${selected.type.replaceAll('_', '-')}`}>
                View {selected.name} <ArrowRightIcon width={16} />
              </Link>
            ) : (
              <Link href={`/locations/${location.id}`}>
                View {location.name} <ArrowRightIcon width={16} />
              </Link>
            )}
          </div>
        </div>
        {selected ? (
          <MouseResult mouse={selected} locations={locations} luck={luck} tryLuck={(n) => setValue(String(n))} />
        ) : (
          <section className={styles.results} aria-label="Minluck results">
            <div aria-live="polite" aria-atomic="true">
              {maximum > 0 ? (
                <>
                  <h2>
                    {reached.length} of {rows.length} mice at {luck} luck
                  </h2>
                  <meter aria-label="Mice at minluck" min={0} max={rows.length} value={reached.length} />
                  {next ? (
                    <p>
                      At <strong>{next} luck</strong> you’ll reach minluck for {new Intl.ListFormat('en').format(names)}
                      .
                    </p>
                  ) : (
                    <p>You’ve reached every recorded {title} minluck here.</p>
                  )}
                </>
              ) : (
                <h2>No {title} minlucks recorded here</h2>
              )}
            </div>
            {next && (
              <button className={controls.cta} onClick={() => setValue(String(next))}>
                Try {next} luck <ArrowRightIcon width={17} />
              </button>
            )}
            {types.length > 0 && !maximum && (
              <div className={styles.alternatives}>
                <p>Try a power type with records in {location.name}.</p>
                {types.map((t) => (
                  <button key={t} onClick={() => setPower(t)}>
                    {powerTypeLabel(t)}
                  </button>
                ))}
              </div>
            )}
            {pending.length > 0 && (
              <section>
                <h3>Below the guarantee</h3>
                {list(pending.slice(0, visiblePending))}
                {pending.length > visiblePending && (
                  <details key={location.id + power}>
                    <summary>Show the rest</summary>
                    {list(pending.slice(visiblePending))}
                  </details>
                )}
              </section>
            )}
            {reached.length > 0 && (
              <section>
                <h3>Guaranteed if attracted</h3>
                {list(reached.reverse())}
              </section>
            )}
            {unavailable.length > 0 && (
              <details key={location.id + power + 'missing'}>
                <summary>
                  No recorded {title} minluck ({unavailable.length})
                </summary>
                {list(unavailable)}
              </details>
            )}
            <p className={styles.note}>
              These counts cover all mice listed for the location, across stages and bait. A missing minluck never
              counts as a guarantee.
            </p>
          </section>
        )}
      </div>
    </>
  );
}
