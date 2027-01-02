import { SectionHeading } from '@/components/section-heading';
import { HEADLINE_PANEL } from '@/components/panel';
import { PageLink } from '@/components/page-link';
import { sqlHash } from '@/lib/archive-sql';
import { archiveEndpoint, type HuntArchive } from '@/lib/hunt-archive';

const labels = {
  'mouse-loot': 'Loot by mouse',
  'item-droppers': 'Mice by item',
  'item-drop-rates': 'Drop rates by setup',
};
const format = new Intl.NumberFormat('en-US');

export function Downloads({ archive }: { archive: HuntArchive }) {
  const { ids, bulk, snapshot_id, counts } = archive;
  return (
    <section className={HEADLINE_PANEL + ' space-y-4 p-4 sm:p-6'}>
      <SectionHeading>Loot downloads</SectionHeading>
      <p>
        Loot totals include only catches with a recorded mouse.{' '}
        {archive.hunt_files ? (
          <>
            For misses and failed attractions, use SQL or the{' '}
            <PageLink href={archive.hunt_files.url}>Parquet file list</PageLink>.
          </>
        ) : (
          'No individual hunt records in this snapshot.'
        )}
      </p>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <PageLink href={ids.url}>MHCT IDs and names ({format.format(ids.bytes)} bytes)</PageLink>
        <PageLink href={archiveEndpoint + '?snapshot=' + snapshot_id}>Manifest and SHA-256 checksums</PageLink>
        <a className="source-link" href={sqlHash()}>
          Query sample or local hunts
        </a>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer py-2 font-semibold">File details</summary>
        <p className="my-2">
          We count each item once per catch and sum positive quantities.
          {archive.hunt_files && ' Dates are UTC. Hunt IDs only match within this snapshot.'}
        </p>
        {(counts.orphan_loot_rows > 0 || counts.orphan_stage_rows > 0) && (
          <p className="my-2">
            Excluded {format.format(counts.orphan_loot_rows)} loot rows and {format.format(counts.orphan_stage_rows)}{' '}
            stage rows without matching hunts.
          </p>
        )}
        <p className="my-2">
          Each part is gzip-compressed JSON. Divide the mouse or item’s MHCT ID by 16 and add 1 to the remainder for the
          part number.
        </p>
        <p className="my-2">ID index columns</p>
        <code className="wrap-anywhere">{ids.fields.join(', ')}</code>
        <p className="my-2">Loot columns</p>
        <code className="wrap-anywhere">{bulk.columns.join(', ')}</code>
      </details>
      {bulk.files.map(({ dataset, parts }) => (
        <details className="border-t border-(--line)" key={dataset}>
          <summary className="cursor-pointer pt-4 font-semibold">
            {labels[dataset]}{' '}
            <span className="text-sm font-normal text-(--muted)">
              ({parts.length} parts, {format.format(parts.reduce((n, p) => n + p.bytes, 0))} bytes)
            </span>
          </summary>
          <ul className="mt-3 grid gap-x-6 sm:grid-cols-2">
            {parts.map((part) => (
              <li
                key={part.part}
                className="flex flex-wrap items-center justify-between gap-2 border-t border-(--line) py-2 text-sm"
              >
                <PageLink href={part.url}>
                  <span className="sr-only">{labels[dataset]}, </span>Part {part.part}
                </PageLink>
                <span className="text-(--muted) tabular-nums">
                  {format.format(part.rows)} rows, {format.format(part.bytes)} bytes
                </span>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </section>
  );
}
