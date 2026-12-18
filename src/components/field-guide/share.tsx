'use client';
import type React from 'react';
import { useState } from 'react';
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import { ShareIcon } from '@heroicons/react/20/solid';
import { csv } from '@/lib/result-export';
import styles from './actions.module.css';

function address() {
  const url = new URL(location.href);
  url.hash = '';
  const plan = document.querySelector<HTMLElement>('main [data-plan]')?.dataset.plan;
  if (plan) {
    url.search = '';
    url.searchParams.set('plan', plan);
  }
  for (const key of ['own_weapons', 'own_bases', 'own_charms']) url.searchParams.delete(key);
  return url.href;
}

function resultRows() {
  const main = document.querySelector('main')!;
  const region = main.querySelector<HTMLElement>('#results');
  const title = main.querySelector('h1')?.innerText ?? 'MouseHunt';
  const metrics = Array.from(region?.querySelectorAll('dl > div') ?? [], (item) => [
    item.querySelector('dt')?.textContent ?? '',
    item.querySelector('dd')?.textContent ?? '',
  ]);
  const clean = (el: Element) => el.textContent?.trim().replace(/\s+/g, ' ') ?? '';
  const context = region?.querySelector<HTMLElement>('[data-export-context]')?.dataset.exportContext;
  const exportList = region?.querySelector<HTMLElement>('[data-export-heading]');
  const ranking = Array.from(
    exportList?.querySelectorAll<HTMLElement>('[data-export-row]') ?? [],
    (row) => JSON.parse(row.dataset.exportRow!) as string[],
  );
  const lines = Array.from(region?.querySelectorAll('[data-export-note]') ?? [], (item) => [clean(item)]);
  const summary = ranking.length
    ? ranking
        .slice(0, 3)
        .map((row) => [row.slice(1, 4).filter(Boolean).join(' + '), row[4] + ' ' + exportList?.dataset.exportHeading])
    : metrics.length || lines.length
      ? [...metrics, ...lines]
      : region
        ? region.innerText
            .split('\n')
            .filter(Boolean)
            .map((line) => [line])
        : [];
  const tables = Array.from(main.querySelectorAll('table'), (table) =>
    Array.from(table.rows, (row) =>
      Array.from(row.cells).flatMap((cell) => {
        const copy = cell.cloneNode(true) as HTMLElement;
        copy.querySelectorAll('[data-export-ignore]').forEach((el) => el.remove());
        return cell.dataset.exportExtra ? [clean(copy), cell.dataset.exportExtra] : [clean(copy)];
      }),
    ),
  );
  if (context) summary.unshift([context]);
  if (exportList)
    tables.unshift([['Rank', 'Weapon', 'Base', 'Charm', exportList.dataset.exportHeading!, 'Catch rate'], ...ranking]);
  return { title, summary, tables };
}

/**
 * A table or a calculator's results make the Discord and CSV options worth showing. Checked each time the menu
 * opens, since a lookup's table only appears once its records load.
 */
function ResultOptions({ always, children }: { always: boolean; children: React.ReactNode }) {
  // Mounted only while the menu is open, so the page is there to look at.
  const [found] = useState(() => always || Boolean(document.querySelector('main table, main #results')));
  return found ? children : null;
}

export function Share({ results = false }: { results?: boolean }) {
  const [status, setStatus] = useState('');
  const [manual, setManual] = useState('');
  async function copy(discord: boolean) {
    const { title, summary } = resultRows();
    const url = address();
    const detail = summary
      .slice(0, 6)
      .map((row) => row.join(' — '))
      .join('\n');
    const message = discord ? '**' + title + '**\n' + detail.slice(0, 1100) + '\n<' + url + '>' : url;
    try {
      await navigator.clipboard.writeText(message);
      setStatus(discord ? 'Results copied' : 'Link copied');
      setManual('');
    } catch {
      setManual(message);
      setStatus('Select and copy below.');
    }
  }
  function download() {
    const { title, summary, tables } = resultRows();
    const rows = tables.length ? tables.flatMap((table, i) => (i ? [[], ...table] : table)) : [[title], ...summary];
    const anchor = document.createElement('a');
    anchor.href = URL.createObjectURL(new Blob([csv(rows)], { type: 'text/csv;charset=utf-8' }));
    anchor.download = location.pathname.slice(1) + '.csv';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
    setStatus('CSV downloaded');
  }
  return (
    <Popover className="relative">
      <PopoverButton
        onClick={() => {
          setStatus('');
          setManual('');
        }}
      >
        <ShareIcon width={17} /> Share
      </PopoverButton>
      <PopoverPanel className={styles.menu}>
        <button type="button" onClick={() => copy(false)}>
          Copy link
        </button>
        <ResultOptions always={results}>
          <button type="button" onClick={() => copy(true)}>
            Copy for Discord
          </button>
          <button type="button" onClick={download}>
            Download CSV
          </button>
        </ResultOptions>
        <p>Links include what you entered. Saved setups and your item list stay on this device.</p>
        <span role="status">{status}</span>
        {manual && (
          <textarea
            className="w-full"
            readOnly
            aria-label="Copy manually"
            onFocus={(e) => e.target.select()}
            value={manual}
          />
        )}
      </PopoverPanel>
    </Popover>
  );
}
