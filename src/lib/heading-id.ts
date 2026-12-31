/**
 * "Treasure chests & the Heart of the Meteor" → "treasure-chests-the-heart-of-the-meteor", for #links within a guide.
 * Kept apart from the Markdown component so code that only needs the ids, such as the agent documents, doesn't load
 * React components.
 */
export function headingSlug(text: string): string | undefined {
  const id = text
    .toLowerCase()
    .replace(/&amp;/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return id || undefined;
}
