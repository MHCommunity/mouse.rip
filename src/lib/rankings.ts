/** Ranking mice by what they give when caught, for the rankings page. */

export interface RankedMouse {
  slug: string;
  name: string;
  group: string;
  /** Within the group, e.g. "Great Winter Hunt" in Event Mice; '' when there isn't one. */
  subgroup: string;
  points: number;
  gold: number;
  wisdom: number;
  /** The mouse's power stat. */
  power: number;
}

export const RANK_BY = ['points', 'gold', 'wisdom', 'power'] as const;

export type RankBy = (typeof RANK_BY)[number];

export function isRankBy(value: string | null | undefined): value is RankBy {
  return (RANK_BY as readonly (string | null | undefined)[]).includes(value);
}

/** Highest first, ties by name. Mice with the same value share the rank of the first of them. */
export function rankMice(mice: RankedMouse[], by: RankBy): { mouse: RankedMouse; rank: number }[] {
  const sorted = [...mice].sort((a, b) => b[by] - a[by] || a.name.localeCompare(b.name));
  const rankOf = new Map<number, number>();
  sorted.forEach((mouse, index) => {
    if (!rankOf.has(mouse[by])) rankOf.set(mouse[by], index + 1);
  });
  return sorted.map((mouse) => ({ mouse, rank: rankOf.get(mouse[by]) ?? 0 }));
}

/**
 * The rankings page's mice as it sends them to the browser: one short array per mouse, with each group's name
 * written once. As objects, the field names and group names repeated 1,311 times were over half the page.
 */
export interface PackedMice {
  groups: string[];
  subgroups: string[];
  /** [slug, name, group index, subgroup index, points, gold, wisdom, power] */
  rows: [string, string, number, number, number, number, number, number][];
}

export function packMice(mice: RankedMouse[]): PackedMice {
  const groups: string[] = [];
  const subgroups: string[] = [];
  const indexIn = (list: string[], value: string) => {
    const found = list.indexOf(value);
    return found === -1 ? list.push(value) - 1 : found;
  };
  return {
    rows: mice.map((mouse) => [
      mouse.slug,
      mouse.name,
      indexIn(groups, mouse.group),
      indexIn(subgroups, mouse.subgroup),
      mouse.points,
      mouse.gold,
      mouse.wisdom,
      mouse.power,
    ]),
    groups,
    subgroups,
  };
}

export function unpackMice({ groups, subgroups, rows }: PackedMice): RankedMouse[] {
  return rows.map(([slug, name, group, subgroup, points, gold, wisdom, power]) => ({
    slug,
    name,
    group: groups[group],
    subgroup: subgroups[subgroup],
    points,
    gold,
    wisdom,
    power,
  }));
}
