// Default footprints adapted with permission from tsitu’s Snowball Showdown Helper.
const shapes = {
  candle: ['.#.', '.#.', '###'],
  candy_cane: ['##', '##', '#.', '#.'],
  cookie: ['##', '#.', '##'],
  large_gift: ['##', '##', '##'],
  scarf: ['.##', '##.'],
  small_gift: ['##', '##'],
  star: ['.#.', '###', '.#.'],
  holiday_tree: ['.#.', '###', '###'],
  wreath: ['###', '#.#', '###'],
  yule_log: ['#####'],
  magical_hat: ['.##.', '.##.', '####'],
};

// A small outline of a shape, the default way up unless given another orientation's rows.
export function silhouette(type, rows = shapes[type]) {
  if (!rows) return '';
  return `<span aria-hidden="true" class="footprint" style="--cols:${rows[0].length}">${[...rows.join('')].map((c) => (c === '#' ? '<i></i>' : '<span></span>')).join('')}</span>`;
}
