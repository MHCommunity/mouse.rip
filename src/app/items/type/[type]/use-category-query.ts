import { useState, useSyncExternalStore } from 'react';

const noSubscribe = () => () => {};
const readSearch = () => window.location.search;
const serverSearch = () => null;

// Keep every item link and jump target in the static page, then apply shared filters on hydration.
export function useCategoryQuery() {
  const search = useSyncExternalStore(noSubscribe, readSearch, serverSearch);
  const [edited, setEdited] = useState<string>();
  const params = new URLSearchParams(edited ?? search ?? '');
  function update(changes: Record<string, string | null>) {
    const url = new URL(window.location.href);
    for (const [key, value] of Object.entries(changes)) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    // A filter can hide the section a visitor originally jumped to.
    url.hash = '';
    window.history.replaceState(null, '', url);
    setEdited(url.search);
  }
  return { params, update, ready: search !== null };
}
