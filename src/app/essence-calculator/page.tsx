'use client';
import Image from 'next/image';

import React, { useEffect, type ChangeEvent } from 'react';

import { useStoredState } from '@/lib/use-stored-state';

import { Button } from '@/components/button';
import { Input } from '@/components/input';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';

import { formatNumber } from '@/utils';
import styles from '@/components/field-guide/calculator.module.css';
import { toolArt } from '@/components/field-guide/tools';

const ESSENCES: string[] = ['Aleth', 'Ber', 'Cynd', 'Dol', 'Est', 'Fel', 'Gur', 'Hix', 'Icuri'];

/** Craft every 3 of an essence up into 1 of the next, all the way to Icuri. */
function calculateFinalEssences(base: number[]): number[] {
  const result = [...base];

  for (let i = 0; i < ESSENCES.length - 1; i++) {
    const craftable = Math.floor(result[i] / 3);
    result[i] = result[i] % 3;
    result[i + 1] += craftable;
  }

  return result;
}

/** How many of each essence can be crafted from the ones below it. */
function computeCraftables(base: number[]): number[] {
  const craftable = Array(ESSENCES.length).fill(0);
  const temp = [...base];

  for (let i = 0; i < ESSENCES.length - 1; i++) {
    craftable[i + 1] = Math.floor(temp[i] / 3);
    temp[i + 1] += craftable[i + 1];
    temp[i] = temp[i] % 3;
  }

  return craftable;
}

function EssenceIcon({ name }: { name: string }) {
  return (
    <Image
      src={`/images/essence/${name.toLowerCase()}.png`}
      width={32}
      height={32}
      alt=""
      className="size-8 shrink-0"
    />
  );
}

/** Saved amounts from an earlier visit: one string of digits per essence. */
function parseAmounts(saved: unknown): string[] | undefined {
  if (!Array.isArray(saved) || saved.length !== ESSENCES.length) return undefined;
  return saved.every((amount) => typeof amount === 'string' && /^\d*$/.test(amount)) ? saved : undefined;
}

export default function EssenceCalculator() {
  const [amounts, setAmounts] = useStoredState<string[]>(
    'mouse.rip:essence-calculator',
    Array(ESSENCES.length).fill(''),
    parseAmounts,
  );

  const handleChange = (idx: number, value: string) => {
    const newAmounts = [...amounts];
    newAmounts[idx] = value.replace(/[^0-9]/g, '');
    setAmounts(newAmounts);
  };

  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (!e.clipboardData) return;
      const text = e.clipboardData.getData('text');
      const pasted = ESSENCES.map((essence) =>
        text.match(new RegExp(`(\\d+[\\d,]*)\\s+${essence} Essence`, 'i'))?.[1].replace(/,/g, ''),
      );
      // A plain number pasted into one box is left to that box.
      if (!pasted.some(Boolean)) return;
      // The amounts are filled in here. Left alone, the browser would also type the whole pasted text into the
      // focused box, which keeps its digits and ends up with a number nobody entered.
      e.preventDefault();
      setAmounts((current) => current.map((amount, idx) => pasted[idx] ?? amount));
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [setAmounts]);

  const base = amounts.map((a) => parseInt(a || '0', 10));
  const hasInput = amounts.some((a) => a !== '');
  const craftableFromLower = computeCraftables(base);
  const finalCounts = calculateFinalEssences(base);

  return (
    <>
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Essence calculator' }]}
      />
      <PageHeader
        image={toolArt['essence-calculator']}
        title="Essence calculator"
        description={
          <>
            Enter your essence counts, or copy them from the{' '}
            <PageLink href="https://www.mousehuntgame.com/inventory.php?tab=crafting&sub_tab=crafting_table">
              Crafting Table
            </PageLink>{' '}
            and paste them anywhere on this page.
          </>
        }
      />

      <div className={styles.split}>
        <form
          data-plan={JSON.stringify(amounts)}
          className={styles.panel}
          onSubmit={(e) => e.preventDefault()}
          aria-label="Essence amounts"
        >
          <h2 className={styles.subheading}>Your essences</h2>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
            {ESSENCES.map((name, index) => (
              <div key={name}>
                <label htmlFor={`essence-${name}`} className="mb-2 flex items-center gap-2 text-sm font-semibold">
                  <EssenceIcon name={name} />
                  {name}
                </label>
                <Input
                  id={`essence-${name}`}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="off"
                  value={amounts[index]}
                  placeholder="0"
                  aria-describedby={`craft-${name}`}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => handleChange(index, e.target.value)}
                />
                <p id={`craft-${name}`} className="mt-1 min-h-5 text-xs text-(--muted)">
                  {craftableFromLower[index] > 0 && <>Can craft {formatNumber(craftableFromLower[index])} more</>}
                </p>
              </div>
            ))}
          </div>
          {hasInput && (
            <Button
              outline
              onClick={() => {
                setAmounts(Array(ESSENCES.length).fill(''));
                document.getElementById(`essence-${ESSENCES[0]}`)?.focus();
              }}
            >
              Clear amounts
            </Button>
          )}
        </form>
        <section id="results" className={`${styles.panel} ${styles.result}`} aria-labelledby="crafted-heading">
          <h2 id="crafted-heading" className={styles.subheading}>
            After crafting
          </h2>
          <div aria-live="polite" aria-atomic="true" className="mt-3 text-sm/6">
            {!craftableFromLower.some((n) => n > 0) && (
              <p>{hasInput && <>Nothing to craft. </>}Three of one essence make one of the next tier, up to Icuri.</p>
            )}
            <ul className="divide-y divide-(--line)">
              {finalCounts
                .map(
                  (count, index) =>
                    count > 0 && (
                      <li
                        key={ESSENCES[index]}
                        className="flex items-center gap-2 py-2 first:font-bold first:text-(--plum)"
                      >
                        <EssenceIcon name={ESSENCES[index]} />
                        {ESSENCES[index]}
                        <span className="ml-auto text-lg">{formatNumber(count)}</span>
                      </li>
                    ),
                )
                .reverse()}
            </ul>
          </div>
        </section>
      </div>
    </>
  );
}
