'use client';

import { createContext, useContext, useState, type CSSProperties, type ReactNode } from 'react';
import { ChoiceGroup } from '@/components/field-guide/choice-group';
import type { Colors } from '../tokens';
import styles from './components.module.css';

const Theme = createContext<CSSProperties>({});
export function usePreviewTheme() {
  return useContext(Theme);
}

export function PreviewTheme({
  aliases,
  light,
  dark,
  children,
}: {
  aliases: Colors;
  light: Colors;
  dark: Colors;
  children: ReactNode;
}) {
  const [mode, setMode] = useState<'light' | 'dark'>('light');
  const colors = mode === 'dark' ? dark : light;
  const style = {
    ...colors,
    colorScheme: mode,
    ...aliases,
    '--color-zinc-400': colors['--muted'],
    '--color-zinc-600': colors['--muted'],
  } as CSSProperties;
  return (
    <Theme.Provider value={style}>
      <div className={styles.toolbar}>
        <p>
          <strong>Wild Rose</strong> · Switch all samples together. Your site theme and saved setups stay as they are.
        </p>
        <ChoiceGroup
          label="Component theme"
          options={[
            { label: 'Day', value: 'light' },
            { label: 'Night', value: 'dark' },
          ]}
          value={mode}
          onChange={setMode}
        />
      </div>
      {children}
    </Theme.Provider>
  );
}

export function Preview({ children }: { children: ReactNode }) {
  const theme = usePreviewTheme();
  return (
    <div className={styles.frame} data-theme={theme.colorScheme} style={theme}>
      {children}
    </div>
  );
}

export function Snippet({ code }: { code: string }) {
  const [message, setMessage] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setMessage('Copied');
    } catch {
      setMessage('Select the code to copy it manually.');
    }
  }
  return (
    <details className={styles.source} onToggle={() => setMessage('')}>
      <summary>View code</summary>
      <pre>
        <code>{code}</code>
      </pre>
      <button type="button" onClick={copy}>
        Copy code
      </button>{' '}
      <span role="status">{message}</span>
    </details>
  );
}
