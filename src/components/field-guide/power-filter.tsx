import { PowerTypeName } from '@/components/power-type';
import { POWER_TYPES, POWER_TYPE_CHIP } from '@/lib/power-types';
import { DirectoryFilters } from './directory-filters';

const powers = POWER_TYPES.map((type) => ({
  value: type,
  label: <PowerTypeName type={type} />,
  tone: POWER_TYPE_CHIP[type],
}));

export function PowerFilter({
  value,
  onChange,
  allLabel,
  label = 'Weak to',
}: {
  value: string | null;
  onChange: (power: string | null) => void;
  allLabel?: string;
  label?: string;
}) {
  return (
    <DirectoryFilters
      label={label}
      showLabel={!allLabel}
      value={value}
      onChange={(next) => onChange(next === value ? null : next)}
      options={allLabel ? [{ value: null, label: allLabel }, ...powers] : powers}
    />
  );
}

export function WeaknessLinks() {
  return (
    <DirectoryFilters
      label="Mice by weakness"
      value={null}
      options={powers.map((option) => ({ ...option, href: '/mice?weakto=' + option.value }))}
    />
  );
}
