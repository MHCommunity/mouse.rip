'use client';

import { useState } from 'react';
import { CheckIcon, ChevronUpDownIcon } from '@heroicons/react/16/solid';
import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { compactSearchText } from '@/lib/normalize-search-text';
import { minluckFor } from '@/lib/power-types';
import { usePreviewTheme } from './preview';
import type { MouseSample } from './demos';
import styles from './components.module.css';

type Place = { id: string; name: string; region: string; image?: string };

export function LocationSelects({ places }: { places: Place[] }) {
  const theme = usePreviewTheme();
  const [id, setId] = useState('seasonal-garden');
  const current = places.find((place) => place.id === id) ?? places[0];
  if (!current) return <p>No sample locations available.</p>;
  return (
    <>
      <div className={styles.pair}>
        <div className={styles.field}>
          <Label htmlFor="native-place">Native select</Label>
          <NativeSelect id="native-place" value={current.id} onChange={(e) => setId(e.target.value)}>
            {places.map((place) => (
              <option key={place.id} value={place.id}>
                {place.name}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className={styles.field}>
          <Label htmlFor="custom-place">Select with regions</Label>
          <Select value={current.id} onValueChange={setId}>
            <SelectTrigger id="custom-place">
              <SelectValue>{current.name}</SelectValue>
            </SelectTrigger>
            <SelectContent style={theme}>
              {places.map((place) => (
                <SelectItem key={place.id} value={place.id} textValue={place.name}>
                  <span className="block font-semibold">{place.name}</span>
                  <span className="block text-xs">{place.region}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className={styles.place} aria-live="polite">
        {current.image && (
          <GameImage src={current.image} width={180} height={90} className="h-24 w-full rounded-md object-cover" />
        )}
        <div>
          <span className="block text-sm text-muted-foreground">{current.region}</span>
          <Link href={`/locations/${current.id}`}>{current.name}&nbsp;→</Link>
        </div>
      </div>
    </>
  );
}

export function MousePicker({ mice }: { mice: MouseSample[] }) {
  const theme = usePreviewTheme();
  const [open, setOpen] = useState(false);
  const [slug, setSlug] = useState('bark');
  const selected = mice.find((mouse) => mouse.slug === slug) ?? mice[0];
  if (!selected) return <p>No sample mice available.</p>;
  const hydro = minluckFor(selected.minlucks, 'hydro');
  return (
    <div className={styles.profile}>
      <GameImage src={selected.image} width={84} height={84} className="rounded-md" />
      <div className="min-w-0" aria-live="polite">
        <Link href={`/mice/${selected.slug}`}>{selected.name}</Link>
        <div className="mt-1 text-sm text-muted-foreground">
          {hydro ? `Hydro minluck · ${hydro}` : 'Hydro minluck unknown'}
        </div>
      </div>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline">
            Choose mouse <ChevronUpDownIcon aria-hidden />
          </Button>
        </PopoverTrigger>
        <PopoverContent aria-label="Choose a mouse" align="end" className="p-0" style={theme}>
          <Command
            label="Find a sample mouse"
            filter={(value, query, keywords = []) => {
              const needle = compactSearchText(query);
              return [value, ...keywords].some((name) => compactSearchText(name).includes(needle)) ? 1 : 0;
            }}
          >
            <CommandInput placeholder="Search sample mice" />
            <CommandList>
              <CommandEmpty>No matches. Try a shorter name.</CommandEmpty>
              {mice.map((mouse) => (
                <CommandItem
                  key={mouse.slug}
                  value={mouse.name}
                  keywords={[mouse.slug]}
                  onSelect={() => {
                    setSlug(mouse.slug);
                    setOpen(false);
                  }}
                >
                  <GameImage src={mouse.image} width={32} height={32} className="shrink-0 rounded" />
                  <span>{mouse.name}</span>
                  {mouse.slug === selected.slug && (
                    <>
                      <CheckIcon aria-hidden className="ml-auto size-4 shrink-0" />
                      <span className="sr-only">Current choice</span>
                    </>
                  )}
                </CommandItem>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
