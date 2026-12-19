'use client';

import { useState } from 'react';
import { ScrollTable } from '@/components/scroll-table';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/native-select';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { formatNumber } from '@/utils';
import styles from './components.module.css';

export type Row = { name: string; count: number | null; rate: number; display: string };

function Rates({ rows, loot = false }: { rows: Row[]; loot?: boolean }) {
  const [ascending, setAscending] = useState(false);
  const sorted = [...rows].sort(
    (a, b) => (ascending ? a.rate - b.rate : b.rate - a.rate) || a.name.localeCompare(b.name),
  );
  const label = loot ? 'Glazy loot drops' : 'Glazy attraction';
  if (!rows.length) return <p role="status">No samples available.</p>;
  return (
    <ScrollTable label={label} rows={rows.length}>
      <Table aria-label={label}>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">{loot ? 'Item' : 'Location'}</TableHead>
            <TableHead scope="col" className="text-right">
              {loot ? 'Catches' : 'Hunts'}
            </TableHead>
            <TableHead scope="col" className="text-right" aria-sort={ascending ? 'ascending' : 'descending'}>
              <button type="button" className="min-h-11 whitespace-nowrap" onClick={() => setAscending(!ascending)}>
                Rate <span aria-hidden>{ascending ? '↑' : '↓'}</span>
              </button>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.map((row) => (
            <TableRow key={row.name}>
              <TableCell>{row.name}</TableCell>
              <TableCell className="text-right">{row.count === null ? 'Unknown' : formatNumber(row.count)}</TableCell>
              <TableCell className="text-right">{row.display}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </ScrollTable>
  );
}

export function Results({ attraction, loot }: { attraction: Row[]; loot: Row[] }) {
  const [state, setState] = useState('ready');
  return (
    <>
      <label className={styles.state}>
        Example state
        <NativeSelect value={state} onChange={(e) => setState(e.target.value)}>
          <option value="ready">Sample data</option>
          <option value="loading">Loading</option>
          <option value="empty">No data</option>
          <option value="error">Error</option>
        </NativeSelect>
      </label>
      <Tabs defaultValue="attraction">
        <TabsList aria-label="Glazy Mouse">
          <TabsTrigger value="attraction">Attraction</TabsTrigger>
          <TabsTrigger value="loot">Loot drops</TabsTrigger>
        </TabsList>
        {['attraction', 'loot'].map((key) => (
          <TabsContent key={key} value={key}>
            {state === 'ready' ? (
              <>
                <p className={styles.note}>
                  {key === 'loot'
                    ? 'Glazy Mouse · Most frequent drops per catch across locations'
                    : 'Glazy Mouse · Glazed Pecan Pecorino Cheese without a charm'}
                </p>
                <Rates loot={key === 'loot'} rows={key === 'loot' ? loot : attraction} />
              </>
            ) : (
              <div className={styles.row}>
                <p role="status">
                  {state === 'loading'
                    ? 'Loading samples…'
                    : state === 'error'
                      ? 'Samples couldn’t load.'
                      : 'No samples for this setup.'}
                </p>
                {state === 'error' && (
                  <Button variant="outline" onClick={() => setState('ready')}>
                    Retry
                  </Button>
                )}
              </div>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </>
  );
}
