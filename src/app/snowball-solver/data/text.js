// Text helpers shared by the viewer's modules.
export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const fmt = (n, d = 0) =>
  Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
export const count = (n, word, plural = word + 's') => fmt(n) + ' ' + (n === 1 ? word : plural);
export const pct = (a, b, d = 1) => (b ? ((100 * a) / b).toFixed(d) + '%' : '–');
