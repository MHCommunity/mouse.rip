import { ItemPicker } from '@/components/item-picker';
import { StatIcon } from '@/components/trap-stat';
import { MANUAL_TYPES, STAT_LIMITS } from '@/lib/catch-rate/options';
import type { TrapTotals } from '@/lib/catch-rate/engine';
import { WHOLE_NUMBERS_ONLY, useWholeNumbers } from '@/lib/whole-number';
import { fieldClasses, labelClasses, typeOption } from './fields';

const types = MANUAL_TYPES.map(typeOption);

export function ManualTrap({ totals, onChange }: { totals: TrapTotals; onChange: (totals: TrapTotals) => void }) {
  const { refused, accept } = useWholeNumbers();
  function field(key: 'power' | 'luck' | 'attraction', label: string) {
    return (
      <label className={labelClasses}>
        <span>
          <StatIcon stat={key === 'attraction' ? 'attraction_bonus' : key} /> {label}
        </span>
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          className={fieldClasses}
          placeholder={key === 'attraction' ? '0' : undefined}
          value={totals[key] ?? ''}
          onChange={(event) => {
            accept(event.target.value.replaceAll('%', ''), (value) => {
              if (Number(value) <= STAT_LIMITS[key])
                onChange({ ...totals, [key]: value === '' ? undefined : Number(value) });
            });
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
      {refused && (
        <p role="alert" className="mt-1 text-xs text-rose-700 dark:text-rose-400">
          {WHOLE_NUMBERS_ONLY}
        </p>
      )}
    </>
  );
}
