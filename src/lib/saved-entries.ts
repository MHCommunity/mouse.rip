// What a calculator keeps in the browser between visits, and puts in a `?plan=` link, is its form's entries as JSON.
// These are the parts of that every calculator shares.

/**
 * Entries as saved. JSON leaves undefined out, and a field that's left out takes its default on the next visit, so a
 * number field that was cleared is saved as null.
 */
export type SavedEntries<E> = { [K in keyof E]: Exclude<E[K], undefined> | (undefined extends E[K] ? null : never) };

/** Each field that is cleared, as `empty`. One level deep: entries with a group of number fields swap that too. */
export const swapCleared = (value: object, empty: null | undefined) =>
  Object.fromEntries(Object.entries(value).map(([key, field]) => [key, field ?? empty]));

/** `toSaved` and `fromSaved` for a form whose entries are `E`. */
export function savedEntries<E extends object>() {
  return {
    toSaved: (entries: E) => swapCleared(entries, null) as SavedEntries<E>,
    fromSaved: (saved: SavedEntries<E>) => swapCleared(saved, undefined) as E,
  };
}

/** A number field's entry: a number, or undefined while the field is cleared. */
export const optionalNumber = (value: unknown) =>
  value === undefined || (typeof value === 'number' && Number.isFinite(value));

/**
 * Whether two sets of entries are the same, by their JSON. Entries hold strings, numbers, booleans, and lists and
 * groups of them. Key order counts, so a parser builds its result in the order of the form's empty entries.
 */
export const sameEntries = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Pick only fields the current form understands, including nested groups such as inventory.
 * Missing fields in older links take their defaults. A different form should leave local values alone.
 * Callers still validate the individual fields before using them.
 */
export function restoreFields<T extends object>(saved: unknown, defaults: T): T | undefined {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return;
  const fields = saved as Record<string, unknown>;
  const entries = { ...defaults };
  let found = false;
  for (const key of Object.keys(defaults) as (keyof T & string)[]) {
    if (!Object.hasOwn(fields, key)) continue;
    const initial = defaults[key];
    const value = fields[key];
    if (initial && typeof initial === 'object' && !Array.isArray(initial)) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return;
      const group = restoreFields(value, initial);
      if (!group) continue;
      entries[key] = group;
    } else {
      entries[key] = value as T[typeof key];
    }
    found = true;
  }
  return found ? entries : undefined;
}
