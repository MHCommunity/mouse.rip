/** The map planner's copy of the treasure map groups: names and mouse ids, small enough to send with the page. */
export type PlannerMapGroups = { map: string; categories: [name: string, mice: number[]][] }[];

export interface MapGroupMatch {
  /** Every map with these groups: the Naughty List, Nice List, and New Year's Party Map share theirs. */
  maps: string[];
  categories: { name: string; mice: number[] }[];
  /** The mice in the plan that none of the categories list. */
  other: number[];
}

/**
 * The map whose groups hold the most of these mice, when at least three of them and half of them are there, with
 * each category's share of the mice. A tie goes to the smaller map, so Cerulean Skyport mice match the Cerulean
 * Skyport Map before the Corsair Chaser Map that includes it.
 */
export function matchMapGroups(ids: number[], groups: PlannerMapGroups): MapGroupMatch | undefined {
  const wanted = new Set(ids);
  const scored = groups.map(({ map, categories }) => {
    const matched = categories
      .map(([name, mice]) => ({ name, mice: mice.filter((id) => wanted.has(id)) }))
      .filter((category) => category.mice.length > 0);
    return {
      map,
      matched,
      count: new Set(matched.flatMap((category) => category.mice)).size,
      size: new Set(categories.flatMap(([, mice]) => mice)).size,
      shape: JSON.stringify(categories),
    };
  });
  scored.sort((a, b) => b.count - a.count || a.size - b.size);
  const best = scored[0];
  if (!best || best.count < 3 || best.count * 2 < wanted.size) return undefined;
  const placed = new Set(best.matched.flatMap((category) => category.mice));
  return {
    maps: scored.filter((entry) => entry.shape === best.shape).map((entry) => entry.map),
    categories: best.matched,
    other: ids.filter((id) => !placed.has(id)),
  };
}
