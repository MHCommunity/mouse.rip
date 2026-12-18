export function planFromLink<T>(search: string, parse: (input: unknown) => T | undefined) {
  const plan = new URLSearchParams(search).get('plan');
  if (!plan || plan.length > 12000) return;
  try {
    return parse(JSON.parse(plan));
  } catch {
    return;
  }
}
