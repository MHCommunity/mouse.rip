import { PowerTypeName } from '@/components/power-type';
import { Link } from '@/components/site-link';
import { SectionHeading } from '@/components/section-heading';
import { GameImage } from '@/components/game-image';
import { itemPath } from '@/lib/crafting';
import { itemImageUrl } from '@/lib/image-urls';
import { libraryResearch, researchEnvelopes, researchQuests, assignmentNotes } from '@/lib/research-assignments';
import { LIBRARY_ENVELOPES } from '@/lib/upstream-data';
import { formatNumber } from '@/utils';

export function LibraryResearch() {
  return (
    <section className="mt-10">
      <SectionHeading id="research">Research assignments</SectionHeading>
      <p className="mt-3 text-sm/6">
        Start with Catalog Library Mice. Complete assignments to earn{' '}
        <Link className="source-link" href="/items/library-point-collectible">
          Library Points
        </Link>{' '}
        and unlock more envelopes.
      </p>
      <ul className="mt-3 grid gap-x-8 sm:grid-cols-2">
        {libraryResearch.map((entry) => (
          <li key={entry.type} className="border-b border-(--line)">
            <Link className="flex items-center gap-3 py-3" href={itemPath(entry.type)}>
              <GameImage src={itemImageUrl(entry.type)} className="size-10 shrink-0" />
              <span>
                <strong className="text-sm source-link">{entry.name}</strong>
                <span className="block text-sm text-(--muted)">
                  {entry.points ? 'Unlocks at ' + formatNumber(entry.points) + ' points' : 'Available from the start'}
                  {entry.type.startsWith('library_m400_') && ' for Counts and Countesses or higher'}
                  {'. Earn '}
                  {formatNumber(entry.reward!)} points.
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function AssignmentNote({ type }: { type: string }) {
  const note =
    type === 'library_power_type_research_quest_item' ? (
      <>
        Bring both <PowerTypeName type="physical" /> and <PowerTypeName type="tactical" /> traps. Check which one the
        assignment calls for before each hunt.
      </>
    ) : (
      assignmentNotes[type]
    );
  return note ? <p className="mt-1 max-w-prose text-(--muted)">{note}</p> : null;
}

export function AssignmentOptions({ type }: { type: string }) {
  const entry = researchEnvelopes.get(type);
  if (!entry) return null;
  return (
    <div className="mt-3 text-sm/6">
      {entry.assignments.length > 1 && <p>You get one of these assignments when you open the envelope.</p>}
      <ul className="mt-2 space-y-3">
        {entry.assignments.map((quest) => (
          <li key={quest.type}>
            <Link href={itemPath(quest.type)} className="inline-flex items-center gap-2 source-link">
              <GameImage src={itemImageUrl(quest.type)} className="size-7" />
              {quest.name}
            </Link>
            <AssignmentNote type={quest.type} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ResearchSource({ type }: { type: string }) {
  const quest = researchQuests.get(type);
  const entry = quest ?? researchEnvelopes.get(type);
  if (!entry && type !== 'library_point_collectible') return null;
  const library = (
    <Link className="source-link" href="/locations/crystal-library#research">
      Crystal Library
    </Link>
  );
  return (
    <div className="mt-3 max-w-prose text-sm/6">
      {quest && (
        <p>
          Open the{' '}
          <Link className="source-link" href={itemPath(quest.type)}>
            {quest.name}
          </Link>{' '}
          envelope.
        </p>
      )}
      {entry?.points !== undefined && (
        <p>
          {entry.type.startsWith('library_m400_') && 'You need Count or Countess rank or higher. '}
          {entry.points ? (
            <>
              You can pick up the envelope at the {library} once you have {formatNumber(entry.points)} Library Points.
            </>
          ) : (
            <>Pick up this first envelope at the {library}.</>
          )}{' '}
          Completing the assignment earns you {formatNumber(entry.reward)} Library Points.
        </p>
      )}
      {!entry && <p>Complete research assignments at the {library}. Each envelope lists the points you can earn.</p>}
      {quest && <AssignmentNote type={type} />}
      {entry?.type === 'library_m400_assignment_convertible' && (
        <p className="mt-2">
          Bring{' '}
          <Link className="source-link" href="/items/fusion-fondue-cheese">
            Fusion Fondue
          </Link>{' '}
          to start the hunt.
        </p>
      )}
      {(LIBRARY_ENVELOPES as readonly string[]).includes(type) && (
        <p className="mt-2">
          <Link className="source-link" href="/locations/crystal-library#research-tasks">
            Mice the research assignments ask for
          </Link>
        </p>
      )}
      {(type === 'library_m400_research_quest_item' || type === 'library_m400_assignment_convertible') && (
        <p className="mt-2">
          <Link className="source-link" href="/mice/m400#m400-locations">
            Where an M400 assignment can send you
          </Link>
        </p>
      )}
    </div>
  );
}
