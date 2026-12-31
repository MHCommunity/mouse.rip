import { useEffect, useRef, useState } from 'react';
import { replaceQuery } from './replace-query';

/** Keep the query and selected group together on Back. The prerendered directory has no search string. */
export function useDirectoryFilters(search: string | undefined, key: string, selection: string) {
  const [query, setQuery] = useState(() => new URLSearchParams(search).get('q') ?? '');
  const [filter, setFilter] = useState(selection);
  const written = useRef(search);
  const sync = search !== undefined;

  useEffect(() => {
    if (!sync) return;
    const params = new URLSearchParams(window.location.search);
    if (query.trim()) params.set('q', query.trim());
    else params.delete('q');
    if (filter) params.set(key, filter);
    else params.delete(key);
    written.current = params.toString();
    replaceQuery(written.current);
  }, [query, filter, key, sync]);

  // Ignore our own edits, but restore both fields on navigation to this same directory.
  useEffect(() => {
    if (search === written.current) return;
    written.current = search;
    setQuery(new URLSearchParams(search).get('q') ?? '');
    setFilter(selection);
  }, [search, selection]);

  function change(text: string, value: string) {
    setQuery(text);
    setFilter(value);
  }

  return { query, filter, change };
}
