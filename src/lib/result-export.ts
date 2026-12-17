export function csv(rows: string[][]) {
  return rows
    .map((row) =>
      row
        .map((value) => {
          const text = /^\s*[=+@-]/.test(value) && !/^[+-]?\d+(\.\d+)?%?$/.test(value) ? "'" + value : value;
          return '"' + text.replaceAll('"', '""') + '"';
        })
        .join(','),
    )
    .join('\r\n');
}

export function planFromLink<T>(search: string, parse: (input: unknown) => T | undefined) {
  const plan = new URLSearchParams(search).get('plan');
  if (!plan || plan.length > 12000) return;
  try {
    return parse(JSON.parse(plan));
  } catch {
    return;
  }
}
