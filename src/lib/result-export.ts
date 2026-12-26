export const MAX_PLAN_LENGTH = 12_000;

export function planFromLink<T>(search: string, parse: (input: unknown) => T | undefined) {
  const plan = new URLSearchParams(search).get('plan');
  if (!plan || plan.length > MAX_PLAN_LENGTH) return;
  try {
    return parse(JSON.parse(plan));
  } catch {
    return;
  }
}
