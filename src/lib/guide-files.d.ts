// The on-site guides, imported as text by src/lib/guide-mentions.ts.
declare module '*.md' {
  const body: string;
  export default body;
}
