import { ItemPicker } from '@/components/item-picker';
import type { Catalog, Population } from '@/lib/catch-rate/data';
import { mouseImageUrl } from '@/lib/image-urls';

export function TargetPicker({
  catalog,
  population,
  value,
  onChange,
  label = 'Target mouse',
}: {
  catalog: Catalog;
  population?: Population;
  value: string;
  onChange: (value: string) => void;
  label?: string;
}) {
  const types = new Set(population?.mice.map((mouse) => mouse.type));
  if (value) types.add(value);
  return (
    <ItemPicker
      label={label}
      value={value}
      clearable
      clearLabel="All mice"
      placeholder="All mice"
      onChange={onChange}
      options={[...types]
        .map((type) => ({
          value: type,
          name: catalog.mice.get(type)?.name ?? 'Unknown mouse',
          image: catalog.mice.has(type) ? mouseImageUrl(type) : undefined,
        }))
        .sort((a, b) => a.name.localeCompare(b.name))}
    />
  );
}
