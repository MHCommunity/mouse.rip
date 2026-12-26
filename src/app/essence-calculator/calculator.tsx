'use client';
import { StartOver } from '@/components/field-guide/start-over';
import Image from 'next/image';

import React, { useEffect, useState, type ChangeEvent } from 'react';

import { useStoredPlan } from '@/lib/use-stored-state';
import { WHOLE_NUMBERS_ONLY, useWholeNumbers } from '@/lib/whole-number';

import { Input } from '@/components/ui/input';
import { Announce } from '@/components/announce';
import { JumpToResults } from '@/components/field-guide/jump-to-results';

import { formatNumber } from '@/utils';
import styles from '@/components/field-guide/calculator.module.css';

import { ESSENCES, craftEssences } from './calc';
import { MAX_DIGITS, parseAmounts, pastedAmounts } from './entries';

const list = new Intl.ListFormat('en', { type: 'conjunction' });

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

export function EssenceCalculator() {
  const [amounts, setAmounts] = useStoredPlan<string[]>(
    'mouse.rip:essence-calculator',
    Array(ESSENCES.length).fill(''),
    parseAmounts,
  );

  const [paste, setPaste] = useState<{ before: string[]; changed: number[] }>();
  const { refused, refuse, accept } = useWholeNumbers();
  const handleChange = (idx: number, value: string) => {
    accept(value, (digits) => {
      if (digits.length > MAX_DIGITS) return refuse();
      if (paste?.changed.includes(idx) && amounts[idx] !== digits) setPaste(undefined);
      setAmounts((current) => current.with(idx, digits));
    });
  };

  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (!e.clipboardData || e.defaultPrevented) return;
      if (e.target instanceof Element && e.target.closest('[role="dialog"]')) return;
      const pasted = pastedAmounts(e.clipboardData.getData('text'));
      if (pasted === undefined) return;
      e.preventDefault();
      if (pasted === null) return refuse();
      const next = amounts.map((amount, idx) => pasted[idx] ?? amount);
      const changed = next.flatMap((value, idx) => (value !== amounts[idx] ? [idx] : []));
      if (!changed.length) return;
      setPaste({ before: amounts, changed });
      setAmounts(next);
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [amounts, setAmounts, refuse]);

  const { craftableFromLower, finalCounts, prisms } = craftEssences(amounts.map(Number));
  const hasInput = amounts.some((a) => a !== '');

  return (
    <div className={styles.split}>
      <form className={styles.panel} onSubmit={(e) => e.preventDefault()} aria-label="Essence amounts">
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
        {refused && (
          <p role="alert" className="mt-1 text-xs text-destructive">
            {WHOLE_NUMBERS_ONLY} Use one count of up to {MAX_DIGITS} digits per essence.
          </p>
        )}
        {paste && (
          <button
            type="button"
            className={styles.inlineAction}
            onClick={() => {
              setAmounts((current) =>
                current.map((value, idx) => (paste.changed.includes(idx) ? paste.before[idx] : value)),
              );
              setPaste(undefined);
              document.getElementById(`essence-${ESSENCES[paste.changed[0]]}`)?.focus();
            }}
          >
            Undo paste
          </button>
        )}
        <StartOver
          className="mt-4"
          value={amounts}
          empty={!hasInput}
          onClear={() => {
            setPaste(undefined);
            setAmounts(Array(ESSENCES.length).fill(''));
            document.getElementById(`essence-${ESSENCES[0]}`)?.focus();
          }}
          onRestore={setAmounts}
          plan={amounts}
        />
        {hasInput && <JumpToResults target="results" />}
      </form>
      <section id="results" className={`${styles.panel} ${styles.result}`} aria-labelledby="crafted-heading">
        <h2 id="crafted-heading" className={styles.subheading}>
          After crafting
        </h2>
        <Announce>
          {hasInput
            ? list.format(
                finalCounts
                  .map((count, index) => (count > 0 ? `${formatNumber(count)} ${ESSENCES[index]}` : ''))
                  .filter(Boolean)
                  .reverse(),
              ) || 'Nothing to craft.'
            : ''}
        </Announce>
        <div className="mt-3 text-sm/6">
          {!craftableFromLower.some((n) => n > 0) && (
            <p>
              {hasInput && <>Nothing to craft. </>}Three of one essence and one Essence Prism make one of the next tier,
              up to Icuri.
            </p>
          )}
          <ul className="divide-y divide-(--line)">
            {finalCounts
              .map(
                (count, index) =>
                  count > 0 && (
                    <li
                      key={ESSENCES[index]}
                      className="flex items-center gap-2 py-2 first:font-semibold first:text-(--plum)"
                    >
                      <EssenceIcon name={ESSENCES[index]} />
                      {ESSENCES[index]}
                      <span className="ml-auto text-lg">{formatNumber(count)}</span>
                    </li>
                  ),
              )
              .reverse()}
          </ul>
          {prisms > 0 && (
            <p className="mt-3">
              Crafting all of it uses {formatNumber(prisms)} Essence {prisms === 1 ? 'Prism' : 'Prisms'}.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
