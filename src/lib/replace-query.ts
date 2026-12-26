/** Keep the current section when a calculator or filter updates its shareable address. */
export function replaceQuery(query: URLSearchParams | string) {
  const search = query.toString();
  if (search === window.location.search.slice(1)) return;
  const url = new URL(window.location.href);
  url.search = search;
  window.history.replaceState(null, '', url);
}
