import type { HuntArchive } from '@/lib/hunt-archive';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/native-select';
import { openRemoteArchive, openArchiveFolder, type LocalArchive } from '@/lib/archive-folder';

export function ArchiveFolder({
  remote,
  archive,
  pinned,
  disabled,
  change,
}: {
  remote?: HuntArchive;
  archive?: LocalArchive | null;
  pinned?: string;
  disabled: boolean;
  change: (next?: LocalArchive | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const checking = useRef<AbortController | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const loadRemote = useEffectEvent(() => void choose());
  useEffect(() => {
    if (remote?.hunt_files) loadRemote();
    return () => checking.current?.abort();
  }, [remote]);
  async function choose(files?: File[]) {
    if (files ? !files.length : !remote?.hunt_files) return;
    checking.current?.abort();
    const controller = new AbortController();
    checking.current = controller;
    change(null);
    setError('');
    setStatus('Reading manifest…');
    try {
      const snapshot = files
        ? await openArchiveFolder(files, controller.signal, setStatus, pinned)
        : await openRemoteArchive(remote!, controller.signal);
      if (!controller.signal.aborted) change(snapshot);
    } catch (e) {
      if (!controller.signal.aborted)
        setError(
          e instanceof SyntaxError
            ? 'Couldn’t read manifest.json.'
            : e instanceof Error
              ? e.message
              : 'Couldn’t open the snapshot.',
        );
    } finally {
      if (!controller.signal.aborted) {
        checking.current = null;
        setStatus('');
      }
    }
  }
  const controls = (
    <div className="space-y-2 text-sm">
      {archive && !archive.remote && (
        <>
          <p className="wrap-anywhere">
            Snapshot <code>{archive.id}</code>, {archive.first} to {archive.last} UTC
          </p>
          {archive.review && <p role="status">This snapshot is under review.</p>}
          {(archive.audit.orphan_loot_rows > 0 || archive.audit.orphan_stage_rows > 0) && (
            <p>
              Excluded {archive.audit.orphan_loot_rows.toLocaleString('en-US')} loot rows and{' '}
              {archive.audit.orphan_stage_rows.toLocaleString('en-US')} stage rows without a matching hunt.
            </p>
          )}
        </>
      )}
      {!archive && !status && pinned && (
        <p className="wrap-anywhere">
          Required snapshot <code>{pinned}</code>.
        </p>
      )}
      {!status && (!archive || archive.remote) && (
        <p>
          Choose the folder with <code>manifest.json</code> and <code>parquet/</code>. Files stay local.
        </p>
      )}
      <input
        hidden
        type="file"
        ref={input}
        aria-label="Snapshot folder"
        {...{ webkitdirectory: '' }}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = '';
          void choose(files);
        }}
      />
      <div className="flex flex-wrap items-center gap-3">
        {status ? (
          <>
            <span role="status">{status}</span>
            <Button
              variant="outline"
              onClick={() => {
                checking.current?.abort();
                checking.current = null;
                setStatus('');
                setError('File check cancelled.');
              }}
            >
              Cancel
            </Button>
          </>
        ) : (
          <>
            {remote?.hunt_files && !archive?.remote && (
              <Button variant="outline" disabled={disabled} onClick={() => void choose()}>
                Use published hunts
              </Button>
            )}
            <Button variant="outline" disabled={disabled} onClick={() => input.current?.click()}>
              {archive && !archive.remote ? 'Change snapshot folder' : 'Open snapshot folder'}
            </Button>
            {archive !== undefined && !pinned && (
              <button
                className="tap-area source-link"
                disabled={disabled}
                onClick={() => {
                  setError('');
                  change(undefined);
                }}
              >
                Use sample hunts
              </button>
            )}
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="wrap-anywhere text-destructive">
          {error}
        </p>
      )}
    </div>
  );
  if (status || error || (pinned && !archive) || (archive && !archive.remote)) return controls;
  return (
    <details className="text-sm">
      <summary className="cursor-pointer font-medium text-(--link)">Data source</summary>
      <div className="mt-2">{controls}</div>
    </details>
  );
}

export function YearRange({
  archive,
  start,
  end,
  change,
  disabled,
}: {
  archive: LocalArchive;
  start: number;
  end: number;
  disabled: boolean;
  change: (start: number, end: number) => void;
}) {
  const years = [...new Set(archive.files.filter((f) => f.table === 'hunts').map((f) => f.year!))].sort();
  return (
    <div className="flex flex-wrap gap-3 text-sm">
      <label>
        From year
        <NativeSelect
          disabled={disabled}
          value={start}
          onChange={(e) => change(Number(e.target.value), Math.max(end, Number(e.target.value)))}
        >
          {years.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </NativeSelect>
      </label>
      <label>
        Through year
        <NativeSelect
          disabled={disabled}
          value={end}
          onChange={(e) => change(Math.min(start, Number(e.target.value)), Number(e.target.value))}
        >
          {years.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </NativeSelect>
      </label>
    </div>
  );
}
