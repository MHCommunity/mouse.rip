import type { ReactNode } from 'react';

export function LoadFailed({
  children,
  retry,
  className = 'text-sm text-destructive',
}: {
  children: ReactNode;
  retry: () => void;
  className?: string;
}) {
  return (
    <p role="alert" className={className}>
      {children}{' '}
      <button type="button" className="tap-area source-link" onClick={retry}>
        Try again
      </button>
    </p>
  );
}
