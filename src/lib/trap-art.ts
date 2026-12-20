/**
 * Which items' pictures come from the game's trap art rather than its large item art. Weapons and skins do; the
 * generated list (item-trap-art.json, from scripts/update-data.js) names the items that break the rule either way.
 */
export const TRAP_ART_RULE = /-(?:weapon|skin)$/;

export type TrapArtExceptions = { add: string[]; remove: string[] };

export function trapArtChecker({ add, remove }: TrapArtExceptions) {
  const added = new Set(add);
  const removed = new Set(remove);
  return (slug: string) => added.has(slug) || (TRAP_ART_RULE.test(slug) && !removed.has(slug));
}
