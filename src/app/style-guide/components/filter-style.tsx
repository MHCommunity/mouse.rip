import { ChoiceGroup } from '@/components/field-guide/choice-group';
import styles from './filter-samples.module.css';

export const filterStyles = [
  { label: 'Square', value: 'square' },
  { label: 'Quiet square', value: 'quiet-square' },
  { label: 'Pills', value: 'pills' },
  { label: 'Quiet pills', value: 'quiet' },
  { label: 'Scrolling pills', value: 'scroll' },
  { label: 'Tabs', value: 'tabs' },
] as const;

export type FilterStyle = (typeof filterStyles)[number]['value'];

export function filterClass(style: FilterStyle) {
  if (style === 'tabs') return undefined;
  const shape = style === 'square' || style === 'quiet-square' ? styles.square : styles.pills;
  return style === 'quiet' || style === 'quiet-square' ? `${shape} ${styles.quiet}` : shape;
}

export function FilterStylePicker({ value, onChange }: { value: FilterStyle; onChange: (value: FilterStyle) => void }) {
  return (
    <div className={styles.comparison}>
      <strong>Filter style</strong>
      <ChoiceGroup label="Filter style" value={value} onChange={onChange} options={filterStyles} />
    </div>
  );
}
