'use client';

import { useState, type CSSProperties } from 'react';
import { ArrowDownTrayIcon, ClipboardIcon } from '@heroicons/react/20/solid';
import { ChoiceGroup } from '@/components/field-guide/choice-group';
import { Wordmark } from '@/components/field-guide/wordmark';
import { Metrics, CatchRateBadge } from '@/components/field-guide/calculator';
import { PUMP_LEVELS, NEXT_PUMP_NACHORE } from '@/app/queso-pump-calculator/calc';
import { formatNumber } from '@/utils';
import { Link } from '@/components/site-link';
import type { PaletteTokens } from './tokens';
import styles from './guide.module.css';

const uses: Record<string, string> = {
  '--soft': 'Map and table headings',
  '--highlight': 'Pink detail',
  '--primary': 'Primary action',
  '--primary-foreground': 'Action text',
  '--primary-hover': 'Action on hover',
  '--selection': 'Selected row',
  '--link': 'Links and focus',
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

export function Palette({
  legacy,
  wild,
}: {
  legacy: PaletteTokens;
  wild: PaletteTokens & { aliases: Record<string, string> };
}) {
  const [palette, setPalette] = useState<'legacy' | 'wild'>('wild');
  const [mode, setMode] = useState<'light' | 'dark'>('light');
  const [level, setLevel] = useState(5);
  const nachore = NEXT_PUMP_NACHORE[level - 1];
  const [message, setMessage] = useState('');
  const colors = (palette === 'wild' ? wild : legacy)[mode];
  const selected = palette === 'wild' ? 'Wild Rose' : 'Field Guide (previous)';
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
      <p>
        Wild Rose keeps the pink detail separate from the darker button fill. Use the link color for focus and the soft
        pink behind a selected row.
      </p>
      <div className={styles.compare}>
        {(
          [
            ['legacy', 'Field Guide (previous)', legacy],
            ['wild', 'Wild Rose', wild],
          ] as const
        ).map(([key, label, tokens]) => {
          const values = tokens[mode];
          return (
            <button
              key={key}
              type="button"
              className={styles.specimen}
              style={
                {
                  ...values,
                  '--link': values['--link'] ?? values['--plum'],
                  '--primary': values['--primary'] ?? values['--gold'],
                  '--primary-foreground': values['--primary-foreground'] ?? values['--gold-ink'],
                  colorScheme: mode,
                } as CSSProperties
              }
              aria-pressed={palette === key}
              onClick={() => {
                setPalette(key);
                setMessage('');
              }}
            >
              <span className={styles.caption}>
                {label}
                <span>{palette === key ? '✓ Selected' : 'View tokens'}</span>
              </span>
              <span className={styles.miniMap}>
                <Wordmark />
              </span>
              <span className={styles.caption}>
                <span>{values['--primary'] ?? values['--gold']}</span>
                <span className={styles.chip}>Check your luck</span>
              </span>
            </button>
          );
        })}
      </div>
      <div className={styles.export}>
        <h3>
          {selected} · {mode === 'dark' ? 'Night' : 'Day'}
        </h3>
        <a
          href={`data:text/css;charset=utf-8,${encodeURIComponent(palette === 'wild' ? wild.css : legacy.css)}`}
          download={palette === 'wild' ? 'mouse-rip-wild-rose.css' : 'mouse-rip-field-guide.css'}
        >
          Download {selected} <ArrowDownTrayIcon width={16} />
        </a>
      </div>
      <div
        style={
          {
            ...colors,
            colorScheme: mode,
            ...(palette === 'wild' ? wild.aliases : {}),
            '--lift': '0 3px var(--shade, var(--wash))',
          } as CSSProperties
        }
        className={styles.sample}
        data-mode={mode}
      >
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
      <p>
        <Link href="/style-guide/components">Try the Wild Rose controls</Link> in Day or Night. The footer controls the
        rest of the site.
      </p>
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
