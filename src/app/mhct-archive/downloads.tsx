import { SectionHeading } from '@/components/section-heading';
import { HEADLINE_PANEL } from '@/components/panel';
import { PageLink } from '@/components/page-link';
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
        Loot totals cover catches with a recorded mouse. We count each item once per catch and sum all positive
        quantities. {!archive.hunt_files && 'Individual hunt records are unavailable in this snapshot.'}
      </p>
      {archive.hunt_files && (
        <p>
          For all hunts, including misses and failed attractions, use SQL or the{' '}
          <PageLink href={archive.hunt_files.url}>Parquet URLs and checksums</PageLink>. Dates are UTC. Hunt IDs only
          match within this snapshot.
        </p>
      )}
      {(counts.orphan_loot_rows > 0 || counts.orphan_stage_rows > 0) && (
        <p className="text-sm">
          The archive excludes {format.format(counts.orphan_loot_rows)} loot rows and{' '}
          {format.format(counts.orphan_stage_rows)} stage rows without matching hunts.
        </p>
      )}
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <PageLink href={ids.url}>MHCT IDs and names ({format.format(ids.bytes)} bytes)</PageLink>
        <PageLink href={archiveEndpoint + '?snapshot=' + snapshot_id}>Manifest and SHA-256 checksums</PageLink>
      </div>
      <p className="text-sm text-(--muted)">
        Each part contains gzip-compressed JSON. To find the part for a mouse or item, divide its MHCT ID by 16 and add
        1 to the remainder.
      </p>
      <details className="text-sm">
        <summary className="cursor-pointer py-2 font-semibold">Column order</summary>
        <p className="my-2">ID index</p>
        <code className="wrap-anywhere">{ids.fields.join(', ')}</code>
        <p className="my-2">Loot rows</p>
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
