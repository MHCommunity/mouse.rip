import type { ReactNode } from 'react';
import clsx from 'clsx';
import { Link } from '@/components/site-link';
import { formatNumber } from '@/utils';
import { FilterRow } from './filter-row';
import styles from './directory-filters.module.css';

type Option = {
  value: string | null;
  label: ReactNode;
  count?: number;
  /** Foreground and hover fill, e.g. the game colors for a power type. */
  tone?: string;
};

type Props = {
  label: string;
  value: string | null;
  showLabel?: boolean;
  className?: string;
} & (
  | { options: Option[]; onChange: (value: string | null) => void }
  | { options: (Option & { href: string })[]; onChange?: never }
);

function content({ label, count }: Option) {
  return (
    <>
      {label}
      {count !== undefined && <small>{formatNumber(count)}</small>}
    </>
  );
}

/** Page destinations stay links, even when they look like the filters on a neighboring directory. */
export function DirectoryFilters(props: Props) {
  const { label, value, className, showLabel } = props;
  const row = clsx(styles.row, className);
  const caption = showLabel && <span className={styles.caption}>{label}</span>;
  const onChange = props.onChange;
  const options = !onChange ? (
    <nav aria-label={label} className={row}>
      {caption}
      {props.options.map((option) => (
        <Link
          key={option.href}
          href={option.href}
          data-slot="directory-option"
          className={clsx(styles.option, option.tone ?? styles.defaultTone)}
          aria-current={value === option.value ? 'page' : undefined}
        >
          {content(option)}
        </Link>
      ))}
    </nav>
  ) : (
    <div role="group" aria-label={label} className={row}>
      {caption}
      {props.options.map((option) => (
        <button
          type="button"
          key={option.value ?? ''}
          data-slot="directory-option"
          className={clsx(styles.option, option.tone ?? styles.defaultTone)}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {content(option)}
        </button>
      ))}
    </div>
  );
  return (
    <FilterRow label={label} value={value}>
      {options}
    </FilterRow>
  );
}

export function ToolCategories({
  groups,
  value,
  onChange,
}: {
  groups: string[];
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  return (
    <DirectoryFilters
      label="Filter tools"
      value={value}
      onChange={onChange}
      options={[{ value: null, label: 'All tools' }, ...groups.map((group) => ({ value: group, label: group }))]}
    />
  );
}
