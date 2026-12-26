const KEY = 'mouse.rip:list-depth';
const HISTORY_LIMIT = 12;

// On browsers without per-entry keys, restrict restoration to the URL reached by Back or Forward.
let returnedTo = '';
export function rememberTraversal() {
  returnedTo = window.location.href;
}

interface Saved {
  entry: string;
  scope: string;
  count: number;
  scrollY: number;
}

function read(): Saved[] {
  try {
    const saved: unknown = JSON.parse(window.sessionStorage.getItem(KEY) ?? 'null');
    if (!Array.isArray(saved)) return [];
    return saved.filter(
      (item): item is Saved =>
        typeof item?.entry === 'string' &&
        typeof item.scope === 'string' &&
        Number.isSafeInteger(item.count) &&
        item.count > 0 &&
        Number.isFinite(item.scrollY),
    );
  } catch {
    return [];
  }
}

export function saveVisit(saved: Saved) {
  try {
    const others = read().filter((item) => item.entry !== saved.entry);
    window.sessionStorage.setItem(KEY, JSON.stringify([saved, ...others].slice(0, HISTORY_LIMIT)));
  } catch {
    // Blocked storage only means Back lands on a shorter list.
  }
}

export function previousVisit(scope: string) {
  // The dev server renders these lists itself for an address with a query. It has no visit to return to.
  if (typeof window === 'undefined') return;
  const entry = window.navigation?.currentEntry?.key;
  if (!entry && returnedTo !== window.location.href) return;
  return read().find((item) => item.entry === (entry || scope) && item.scope === scope);
}

export function startVisit() {
  returnedTo = '';
  return window.navigation?.currentEntry?.key;
}
