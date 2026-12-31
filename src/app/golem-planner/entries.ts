import { countWithinRange } from '@/components/field-guide/calculator';
import { GOLEM_LOCATIONS, MAX_GOLEM_LEVEL } from '@/lib/golem-planner';
import { optionalNumber, restoreFields, savedEntries, type SavedEntries } from '@/lib/saved-entries';

/** What the form holds. A cleared number field is undefined, so a blank field is not a zero. */
export interface Entries {
  /** The environment id of the golems' destination, or '' before one is chosen. */
  location: string;
  level: number | undefined;
  heads: number | undefined;
  torsos: number | undefined;
  limbs: number | undefined;
  /** Golems to send. Blank sends as many as the parts build. */
  golems: number | undefined;
  hats: number | undefined;
  scarves: number | undefined;
  /** Golems claimed so far this event, for the reward track. */
  claimed: number | undefined;
  shards: number | undefined;
  /** An item type to plan for, or ''. */
  target: string;
  wanted: number | undefined;
}

export const EMPTY: Entries = {
  location: '',
  level: undefined,
  heads: undefined,
  torsos: undefined,
  limbs: undefined,
  golems: undefined,
  hats: undefined,
  scarves: undefined,
  claimed: undefined,
  shards: undefined,
  target: '',
  wanted: undefined,
};

/** The most of anything the form takes: more golems or parts than anyone holds, and still a safe sum. */
export const MAX_COUNT = 1_000_000;

export type Saved = SavedEntries<Entries>;
export const { toSaved, fromSaved } = savedEntries<Entries>();
export const EMPTY_SAVED = toSaved(EMPTY);

const COUNTS = ['heads', 'torsos', 'limbs', 'golems', 'hats', 'scarves', 'claimed', 'shards', 'wanted'] as const;
const locationIds = new Set(GOLEM_LOCATIONS.map((location) => location.id));

/**
 * Entries saved on an earlier visit or carried by a link. A location the table no longer has is dropped, and each
 * number is held to its field's range; anything of the wrong kind discards the save.
 */
export function parseEntries(saved: unknown): Saved | undefined {
  const fields = restoreFields(saved, EMPTY_SAVED);
  if (!fields) return undefined;
  const entries = fromSaved(fields);
  const valid =
    typeof entries.location === 'string' &&
    typeof entries.target === 'string' &&
    optionalNumber(entries.level) &&
    COUNTS.every((key) => optionalNumber(entries[key]));
  if (!valid) return undefined;
  const counts = Object.fromEntries(COUNTS.map((key) => [key, countWithinRange(entries[key], MAX_COUNT)]));
  return toSaved({
    ...entries,
    ...counts,
    location: locationIds.has(entries.location) ? entries.location : '',
    level: entries.level === undefined ? undefined : Math.min(MAX_GOLEM_LEVEL, Math.max(1, Math.round(entries.level))),
  });
}
