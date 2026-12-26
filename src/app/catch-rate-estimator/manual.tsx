import { useId, useState } from 'react';
import { formatNumber } from '@/utils';
import { Input } from '@/components/ui/input';
import { ItemPicker } from '@/components/item-picker';
import { StatIcon } from '@/components/trap-stat';
import { MANUAL_TYPES, STAT_LIMITS } from '@/lib/catch-rate/options';
import type { TrapTotals } from '@/lib/catch-rate/engine';
import { WHOLE_NUMBERS_ONLY, wholeNumber } from '@/lib/whole-number';
import { labelClasses, typeOption } from './fields';

const types = MANUAL_TYPES.map(typeOption);

export function ManualTrap({ totals, onChange }: { totals: TrapTotals; onChange: (totals: TrapTotals) => void }) {
  const messageId = useId();
  const [error, setError] = useState<{ field: keyof TrapTotals; message: string }>();
  function field(key: 'power' | 'luck' | 'attraction', label: string) {
    return (
      <label className={labelClasses}>
        <span>
          <StatIcon stat={key === 'attraction' ? 'attraction_bonus' : key} /> {label}
        </span>
        <Input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          aria-describedby={error?.field === key ? messageId : undefined}
          onBlur={() => setError(undefined)}
          placeholder={key === 'attraction' ? '0' : undefined}
          value={totals[key] ?? ''}
          onChange={(event) => {
            const raw = event.target.value;
            const digits = wholeNumber(key === 'attraction' ? raw.replace(/(\d)\s*%\s*$/, '$1') : raw);
            if (digits === undefined || Number(digits) > STAT_LIMITS[key]) {
              setError({
                field: key,
                message:
                  digits === undefined
                    ? WHOLE_NUMBERS_ONLY
                    : `Enter a whole number from 0 to ${formatNumber(STAT_LIMITS[key])}.`,
              });
              return;
            }
            setError(undefined);
            onChange({ ...totals, [key]: digits === '' ? undefined : Number(digits) });
          }}
        />
      </label>
    );
  }
  return (
    <>
      <p className="text-sm text-(--muted)">Use the totals shown in camp, including bonuses.</p>
      <ItemPicker
        label="Power type"
        value={totals.powerType}
        options={types}
        onChange={(powerType) => onChange({ ...totals, powerType })}
      />
      <div className="grid grid-cols-2 gap-3">
        {field('power', 'Power')}
        {field('luck', 'Luck')}
      </div>
      {field('attraction', 'Attraction bonus (%)')}
      {error && (
        <p id={messageId} role="alert" className="mt-1 text-xs text-destructive">
          {error.message}
        </p>
      )}
    </>
  );
}
