'use client';

import { useState, type CSSProperties } from 'react';
import { ClipboardIcon } from '@heroicons/react/20/solid';
import { ChoiceGroup } from '@/components/field-guide/choice-group';
import { Wordmark } from '@/components/field-guide/wordmark';
import { Metrics, CatchRateBadge } from '@/components/field-guide/calculator';
import { PUMP_LEVELS, NEXT_PUMP_NACHORE } from '@/app/queso-pump-calculator/calc';
import { formatNumber } from '@/utils';
import styles from './guide.module.css';

const uses: Record<string, string> = {
  '--paper': 'Page',
  '--panel': 'Raised surface',
  '--wash': 'Inset area',
  '--ink': 'Headings and text',
  '--muted': 'Captions',
  '--plum': 'Links and selection',
  '--blush': 'Highlighted row',
  '--brass': 'Frame and trim',
  '--line': 'Dividers',
  '--shade': 'Depth and tracks',
  '--field': 'Input surface',
  '--field-edge': 'Input outline',
  '--positive': 'High catch rate',
  '--positive-bg': 'High rate fill',
  '--caution': 'Medium catch rate',
  '--caution-bg': 'Medium rate fill',
  '--negative': 'Low catch rate',
  '--negative-bg': 'Low rate fill',
  '--gold': 'Primary action',
  '--gold-hover': 'Action on hover',
  '--gold-ink': 'Action text',
  '--gold-edge': 'Action outline',
};
const modes = [
  { label: 'Day', value: 'light' },
  { label: 'Night', value: 'dark' },
] as const;

export function Palette({ light, dark }: { light: Record<string, string>; dark: Record<string, string> }) {
  const [mode, setMode] = useState<'light' | 'dark'>('light');
  const [level, setLevel] = useState(5);
  const nachore = NEXT_PUMP_NACHORE[level - 1];
  const [message, setMessage] = useState('');
  const colors = mode === 'light' ? light : dark;
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setMessage(`Copied ${value}`);
    } catch {
      setMessage(`Copy this value manually — ${value}`);
    }
  }
  return (
    <section id="palette">
      <div className={styles.bar}>
        <h2>Color</h2>
        <ChoiceGroup
          label="Sample palette"
          value={mode}
          options={modes}
          onChange={(next) => {
            setMode(next);
            setMessage('');
          }}
        />
      </div>
      <div style={colors as CSSProperties} className={styles.sample} data-mode={mode}>
        <div className={styles.landscape}>
          <Wordmark />
        </div>
        <div className={styles.sampleBody}>
          <div>
            <h3>Queso pump</h3>
            <label className={styles.sampleField}>
              Pump level
              <select value={level} onChange={(e) => setLevel(Number(e.target.value))}>
                {PUMP_LEVELS.map((_, i) => (
                  <option key={i + 1} value={i + 1}>
                    Level {i + 1}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div aria-live="polite" aria-atomic="true">
            <Metrics
              items={[
                ['Bland Queso per catch', formatNumber(PUMP_LEVELS[level - 1])],
                ['Nachore for next level', nachore === null ? 'Max' : formatNumber(nachore)],
              ]}
            />
          </div>
        </div>
        <div className={styles.badges}>
          <h3>Catch rates</h3>
          {[0.925, 0.687, 0.152].map((rate) => (
            <CatchRateBadge key={rate} rate={rate} />
          ))}
        </div>
      </div>
      <div className={styles.copyHint}>
        <span>Choose a token or hex value to copy it.</span>
        <span role="status">{message}</span>
      </div>
      <ul className={styles.swatches}>
        {Object.entries(colors).map(([name, hex]) => (
          <li key={name}>
            <span style={{ background: hex }} aria-hidden="true" />
            <div>
              <button onClick={() => copy(`var(${name})`)} aria-label={`Copy CSS variable ${name}`}>
                {name}
              </button>
              <small>{uses[name]}</small>
            </div>
            <button onClick={() => copy(hex)} aria-label={`Copy ${name} hex ${hex}`}>
              {hex} <ClipboardIcon width={15} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
