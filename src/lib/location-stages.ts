/**
 * What MHCT's stage strings mean, and the order the game goes through them.
 *
 * MHCT records each hunt's stage as a plain string ("Spring", "Floors 9-15 - Bard", "Low/High/Medium"), with no
 * order and no explanation. src/data/location-stages.json gives each location's stages in game order with what
 * changes them and how to reach them. Small locations list every stage; Floating Islands, Valour Rift, and other
 * regular ones use patterns, where `$1` in a group or note is the pattern's first capture.
 *
 * Safe to import from client components: it reads only the stage data.
 */
import data from '@/data/location-stages.json';

/** What moves a hunter from one stage to another. */
export type StageChange = 'timer' | 'progress' | 'item' | 'choice' | 'chance';

interface StageRule {
  /** An exact stage string. '-' stands for hunts MHCT recorded without a stage. */
  stage?: string;
  /** A regular expression for a family of stage strings. */
  pattern?: string;
  /** For a pattern, the game order of each capture's values. A value not listed sorts after, alphabetically. */
  order?: string[][];
  /** The location page heading these stages share. Defaults to the stage itself. */
  group?: string;
  changes: StageChange;
  /** Left out where the stage's name says it all ("Wave 2"). */
  note?: string;
}

interface LocationStageData {
  /** The location page's headings in game order, each with a note. Without it, every stage is its own heading. */
  groups?: { name: string; note: string }[];
  stages: StageRule[];
}

export interface StageInfo {
  stage: string;
  /** The location page heading the stage is listed under. */
  group: string;
  /** How to reach the group, for its heading. */
  groupNote?: string;
  /** How to reach this stage, in one line. */
  note?: string;
  changes: StageChange;
  /** Game order: the group's place, then the rule's, then each capture's. */
  key: number[];
}

/** MHCT's stage for a hunt with none; attraction rows have null there instead. */
export const NO_STAGE = '-';

const LOCATIONS = data as Record<string, LocationStageData>;

interface CompiledRule extends StageRule {
  regex?: RegExp;
}

interface CompiledLocation {
  rules: CompiledRule[];
  groups: Map<string, { index: number; note: string }>;
}

const compiled = new Map<string, CompiledLocation | null>();

function compile(location: string): CompiledLocation | null {
  if (compiled.has(location)) return compiled.get(location) ?? null;
  const entry = Object.hasOwn(LOCATIONS, location) ? LOCATIONS[location] : undefined;
  const result = entry
    ? {
        rules: entry.stages.map((rule) => ({ ...rule, regex: rule.pattern ? new RegExp(rule.pattern) : undefined })),
        groups: new Map((entry.groups ?? []).map((group, index) => [group.name, { index, note: group.note }])),
      }
    : null;
  compiled.set(location, result);
  return result;
}

function fill(template: string, captures: string[]): string {
  return template.replace(/\$(\d)/g, (_, digit: string) => captures[Number(digit) - 1] ?? '');
}

/** The locations with stage records, by their MHCT name. */
export function stageLocations(): string[] {
  return Object.keys(LOCATIONS);
}

/** Whether MHCT splits this location's hunts into stages. */
export function hasStageData(location: string): boolean {
  return compile(location) !== null;
}

/** What a stage string means at a location, or undefined when the data doesn't know it. A null stage is '-'. */
export function stageInfo(location: string, stage: string | null | undefined): StageInfo | undefined {
  const entry = compile(location);
  if (!entry) return;
  const name = stage || NO_STAGE;
  for (const [index, rule] of entry.rules.entries()) {
    let captures: string[] = [];
    if (rule.regex) {
      const match = rule.regex.exec(name);
      if (!match) continue;
      captures = match.slice(1).map((capture) => capture ?? '');
    } else if (rule.stage !== name) {
      continue;
    }
    const group = rule.group ? fill(rule.group, captures) : name;
    const known = entry.groups.get(group);
    const note = rule.note && fill(rule.note, captures);
    const ranks = captures.map((capture, i) => {
      const values = rule.order?.[i] ?? [];
      const rank = values.indexOf(capture);
      return rank === -1 ? values.length : rank;
    });
    return {
      stage: name,
      group,
      groupNote: known?.note ?? note,
      note,
      changes: rule.changes,
      // A location without a group list orders by rule, so a pattern's stages sit together in capture order.
      key: [known?.index ?? (entry.groups.size ? entry.groups.size : index), index, ...ranks],
    };
  }
}

/** The one-line note for a stage, for a mouse page row or a picker. */
export function stageNote(location: string, stage: string | null | undefined): string | undefined {
  return stage ? stageInfo(location, stage)?.note : undefined;
}

function compareKeys(a: number[], b: number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (a[i] ?? -1) - (b[i] ?? -1);
    if (diff) return diff;
  }
  return 0;
}

/**
 * Game order for two stages at a location. '-' (no stage) comes first, then known stages in order, then any the
 * data doesn't know yet, alphabetically.
 */
export function compareStages(location: string, a: string, b: string): number {
  if (a === b) return 0;
  const infoA = stageInfo(location, a);
  const infoB = stageInfo(location, b);
  const bare = (stage: string, info: StageInfo | undefined) => stage === NO_STAGE && !info;
  if (bare(a, infoA) !== bare(b, infoB)) return bare(a, infoA) ? -1 : 1;
  if (infoA && infoB) return compareKeys(infoA.key, infoB.key) || a.localeCompare(b);
  if (infoA || infoB) return infoA ? -1 : 1;
  return a.localeCompare(b);
}

/** A location's stages in game order. Returns a new array. */
export function sortStages(location: string, stages: readonly string[]): string[] {
  return stages.toSorted((a, b) => compareStages(location, a, b));
}

/** The location's headings in game order, with their notes, when the data groups its stages. */
export function stageGroupNotes(location: string): { name: string; note: string }[] {
  const entry = Object.hasOwn(LOCATIONS, location) ? LOCATIONS[location] : undefined;
  return entry?.groups ?? [];
}
