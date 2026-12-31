import { Fragment } from 'react';
import clsx from 'clsx';
import { Link } from '@/components/site-link';
import { WideTable } from '@/components/wide-table';
import { getCatchRateData } from '@/lib/game-data';
import { MECHANICS_SOURCES, inlineParts, mechanicsSections, type Block, type MechanicsSection } from '@/lib/mechanics';
import styles from './reference.module.css';

/** Text with its `[text](href)` links made into links. */
function Inline({ text }: { text: string }) {
  return inlineParts(text).map((part, i) =>
    typeof part === 'string' ? (
      <Fragment key={i}>{part}</Fragment>
    ) : part.href.startsWith('/') ? (
      <Link key={i} href={part.href}>
        {part.text}
      </Link>
    ) : (
      <a key={i} href={part.href}>
        {part.text}
      </a>
    ),
  );
}

function BlockView({ block }: { block: Block }) {
  switch (block.kind) {
    case 'p':
      return (
        <p>
          <Inline text={block.text} />
        </p>
      );
    case 'h3':
      return <h3>{block.text}</h3>;
    case 'formula':
      return (
        <p className="overflow-x-auto rounded-md bg-(--wash) px-3 py-2 font-mono text-sm whitespace-nowrap">
          {block.text}
        </p>
      );
    case 'list':
      return (
        <ul className="list-disc pl-5">
          {block.items.map((entry) => (
            <li key={entry}>
              <Inline text={entry} />
            </li>
          ))}
        </ul>
      );
    case 'table':
      return (
        <WideTable className="overflow-x-auto rounded-xl ring-1 ring-(--line)">
          <table className="min-w-full text-sm">
            <thead className="bg-(--wash)">
              <tr>
                {block.head.map((heading, i) => (
                  <th
                    key={heading}
                    scope="col"
                    className={clsx('px-3 py-2 font-semibold', block.numeric?.includes(i) ? 'text-right' : 'text-left')}
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row) => (
                <tr key={row[0]} className="border-t border-(--line)">
                  {row.map((value, i) => (
                    <td
                      key={i}
                      className={clsx(
                        'px-3 py-2',
                        block.numeric?.includes(i) ? 'text-right tabular-nums' : 'text-left',
                      )}
                    >
                      <Inline text={value} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </WideTable>
      );
    case 'action':
      return <Link href={block.href}>{block.text}</Link>;
  }
}

function Paper({ section }: { section: MechanicsSection }) {
  return (
    <section className={styles.paper}>
      <h2>{section.title}</h2>
      {section.blocks.map((block, i) => (
        <BlockView key={i} block={block} />
      ))}
    </section>
  );
}

/** Half sections sit side by side in pairs; the rest take the full width. */
function layout(sections: MechanicsSection[]): MechanicsSection[][] {
  const rows: MechanicsSection[][] = [];
  for (const section of sections) {
    const last = rows[rows.length - 1];
    if (section.half && last?.length === 1 && last[0].half) last.push(section);
    else rows.push([section]);
  }
  return rows;
}

export function Mechanics() {
  const sections = mechanicsSections(getCatchRateData());
  return (
    <>
      {layout(sections).map((row) =>
        row.length === 2 ? (
          <div key={row[0].title} className={styles.split}>
            <Paper section={row[0]} />
            <Paper section={row[1]} />
          </div>
        ) : (
          <Paper key={row[0].title} section={row[0]} />
        ),
      )}
      <p className="text-sm text-(--muted)">
        <Inline text={MECHANICS_SOURCES.replace(/^\*|\*$/g, '')} />
      </p>
    </>
  );
}
