import { MagnifyingGlassIcon } from '@heroicons/react/20/solid';
import type { ComponentProps } from 'react';
import styles from './search-field.module.css';

/** Keep the caller's input ref, keyboard behaviour and live count when filtering a list. */
export function SearchField({ children, className, ...props }: ComponentProps<'input'>) {
  return (
    <span className={styles.field + (className ? ' ' + className : '')}>
      <MagnifyingGlassIcon aria-hidden="true" className="size-5 shrink-0" />
      <input type="search" autoComplete="off" {...props} />
      {children}
    </span>
  );
}
