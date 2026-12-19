'use client';

import { useState, useSyncExternalStore } from 'react';
import { CalculatorWorkspace, CatchRateBadge, Metrics } from '@/components/field-guide/calculator';
import { ChoiceGroup } from '@/components/field-guide/choice-group';
import { SearchField } from '@/components/field-guide/search-field';
import { StartOver } from '@/components/field-guide/start-over';
import { GameImage } from '@/components/game-image';
import { ItemPicker, type PickerOption } from '@/components/item-picker';
import { Link } from '@/components/site-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { NEXT_PUMP_NACHORE, PUMP_LEVELS } from '@/app/queso-pump-calculator/calc';
import { planFromLink } from '@/lib/result-export';
import { miceForPower } from '@/lib/power-types';
import type { SlimMouse } from '@/types';
import { formatNumber } from '@/utils';
import { usePreviewTheme } from './preview';
import styles from './components.module.css';

const noSubscribe = () => () => {};

export function Actions() {
  const search = useSyncExternalStore(
    noSubscribe,
    () => window.location.search,
    () => '',
  );
  const linked = planFromLink(search, (input) => {
    if (input && typeof input === 'object' && 'luck' in input && (input.luck === 55 || input.luck === 50))
      return input.luck;
  });
  const [edited, setLuck] = useState<number>();
  const luck = edited ?? linked ?? 55;
  return (
    <div className={styles.row}>
      <Button asChild>
        <Link href="/minlucks">Check your luck</Link>
      </Button>
      <span role="status">{luck} luck</span>
      <Button variant="outline" onClick={() => setLuck(luck === 55 ? 50 : 55)}>
        Try {luck === 55 ? 50 : 55} luck
      </Button>
      <StartOver value={luck} empty={!luck} plan={{ luck }} onClear={() => setLuck(0)} onRestore={setLuck} />
    </div>
  );
}

export function Fields({ options }: { options: PickerOption[] }) {
  const [mouse, setMouse] = useState(options[0]?.value ?? '');
  const [hunts, setHunts] = useState('10');
  const [disabled, setDisabled] = useState(false);
  const invalid = !Number.isInteger(Number(hunts)) || Number(hunts) < 1;
  const theme = usePreviewTheme();
  return (
    <>
      <div className={styles.fields}>
        <ItemPicker
          optionsStyle={{ ...theme, minWidth: 0 }}
          label="Mouse"
          options={options}
          value={mouse}
          onChange={setMouse}
          disabled={disabled}
          required
        />
        <div className={styles.field}>
          <label htmlFor="hunts" className="text-sm font-medium">
            Hunts
          </label>
          <Input
            id="hunts"
            type="number"
            min="1"
            required
            value={hunts}
            disabled={disabled}
            onChange={(e) => setHunts(e.target.value)}
            aria-invalid={invalid}
            aria-describedby={invalid ? 'hunts-error' : undefined}
          />
        </div>
        <div className={styles.field}>
          <label htmlFor="power" className="text-sm font-medium">
            Power type
          </label>
          <NativeSelect id="power" disabled={disabled}>
            <option>Hydro</option>
            <option>Physical</option>
          </NativeSelect>
        </div>
      </div>
      <p id="hunts-error" role="alert" className="text-destructive empty:hidden">
        {invalid ? 'Enter a whole number of hunts, at least 1.' : ''}
      </p>
      <label className={styles.toggle}>
        <input type="checkbox" checked={disabled} onChange={(e) => setDisabled(e.target.checked)} /> Disable fields
      </label>
    </>
  );
}

export type MouseSample = { id: number; name: string; slug: string; image: string; minlucks: SlimMouse['minlucks'] };
export function Minlucks({ mice }: { mice: MouseSample[] }) {
  const [query, setQuery] = useState('');
  const [power, setPower] = useState<'physical' | 'hydro'>('physical');
  const eligible = miceForPower(mice, power);
  const visible = eligible.filter((mouse) => mouse.name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      <div className={styles.filters}>
        <SearchField
          aria-label="Filter sample mice"
          placeholder="Filter sample mice"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <ChoiceGroup
          label="Minluck power type"
          value={power}
          onChange={setPower}
          options={[
            { label: 'Hydro', value: 'hydro' },
            { label: 'Physical', value: 'physical' },
          ]}
        />
      </div>
      <div className={styles.row} role="status">
        {visible.length ? `Showing ${visible.length} of ${eligible.length} mice` : 'No matching mice.'}
        {query && (
          <Button variant="link" onClick={() => setQuery('')}>
            Clear search
          </Button>
        )}
      </div>
      <ul>
        {visible.map((mouse) => {
          const value = mouse.minlucks[power];
          return (
            <li key={mouse.slug} className={styles.mouse}>
              <GameImage src={mouse.image} width={36} height={36} />
              <Link href={`/mice/${mouse.slug}`}>{mouse.name}</Link>
              <strong>{value} luck</strong>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export function Pump() {
  const [level, setLevel] = useState(5);
  const [saved, setSaved] = useState<number>();
  const amount = PUMP_LEVELS[level - 1];
  const cost = NEXT_PUMP_NACHORE[level - 1];
  return (
    <>
      <CalculatorWorkspace
        title="Queso River"
        location="queso-river"
        figure={`${amount} per catch`}
        summary={
          <Metrics
            items={[
              ['Bland Queso per catch', formatNumber(amount)],
              ['Nachore for next level', cost === null ? 'Max' : formatNumber(cost)],
            ]}
          />
        }
      >
        <div className={styles.field}>
          <label htmlFor="pump" className="text-sm font-medium">
            Pump level
          </label>
          <NativeSelect id="pump" value={level} onChange={(e) => setLevel(Number(e.target.value))}>
            {PUMP_LEVELS.map((n, i) => (
              <option key={n} value={i + 1}>
                Level {i + 1}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className={styles.row}>
          <Button onClick={() => setSaved(level)} disabled={saved === level}>
            Save level
          </Button>
          {saved && (
            <Button variant="outline" onClick={() => setLevel(saved)}>
              Load level {saved}
            </Button>
          )}
        </div>
        <p role="status">
          {saved ? `Level ${saved} saved for this visit.` : 'This example only saves the pump level.'}
        </p>
      </CalculatorWorkspace>
      <div className={styles.row}>
        Sample catch rates{' '}
        {[0.8, 0.4, 0.399].map((rate) => (
          <CatchRateBadge key={rate} rate={rate} />
        ))}
      </div>
    </>
  );
}
