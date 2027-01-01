// Each solver's color and shape, used everywhere on the site. The shape is for anyone who can't tell
// two colors apart, so show it wherever the color appears.
//
// The colors are the eight --sv-* tokens in viewer.css, validated as a set. uniform-1 only appears
// in the live-board charts and prior-all-1 only in the replay charts, so they share a color and
// differ by shape.
const IDENTITY = {
  'prior-1': { color: 'var(--sv-blue)', shape: 'circle' },
  'prior-2-plan': { color: 'var(--sv-orange)', shape: 'square' },
  'uniform-2': { color: 'var(--sv-aqua)', shape: 'plus' },
  'prior-all-1': { color: 'var(--sv-yellow)', shape: 'pentagon' },
  'uniform-1': { color: 'var(--sv-yellow)', shape: 'down' },
  'planner-1': { color: 'var(--sv-magenta)', shape: 'hexagon' },
  'prior-all-1-plan': { color: 'var(--sv-green)', shape: 'diamond' },
  'generator-1-plan': { color: 'var(--sv-violet)', shape: 'triangle' },
  'beta-1': { color: 'var(--sv-red)', shape: 'star' },
  userscript: { color: 'var(--ink)', shape: 'cross' },
  layouts: { color: 'var(--grey)', shape: 'sparkle' },
};
const OTHER = { color: 'var(--grey)', shape: 'circle' };

const SHAPES = [
  'circle',
  'square',
  'plus',
  'pentagon',
  'down',
  'hexagon',
  'diamond',
  'triangle',
  'star',
  'cross',
  'sparkle',
];

const identity = (name) => IDENTITY[name] ?? (/^(layouts|bias)-/.test(name) ? IDENTITY.layouts : OTHER);
const solverColor = (name) => identity(name).color;
const solverShape = (name) => identity(name).shape;

const round = (v) => Math.round(v * 100) / 100;
const polygon = (points) => 'M' + points.map(([x, y]) => `${round(x)},${round(y)}`).join('L') + 'Z';
// A regular polygon with n corners, the first pointing up, scaled to fill the same area as a circle of radius r.
const regular = (n, r, turn = 0) =>
  polygon(
    Array.from({ length: n }, (_, i) => {
      const a = -Math.PI / 2 + turn + (2 * Math.PI * i) / n;
      return [r * Math.cos(a), r * Math.sin(a)];
    }),
  );
const starPoints = (n, outer, inner) =>
  polygon(
    Array.from({ length: n * 2 }, (_, i) => {
      const a = -Math.PI / 2 + (Math.PI * i) / n;
      const r = i % 2 ? inner : outer;
      return [r * Math.cos(a), r * Math.sin(a)];
    }),
  );

/**
 * An SVG path for a shape centered on 0,0, sized so every shape looks about as big as a circle of radius r.
 *
 * @param {string} shape One of SHAPES.
 * @param {number} r     The radius.
 *
 * @return {string} Path data.
 */
const shapePath = (shape, r) => {
  const k = (f) => round(r * f);
  switch (shape) {
    case 'square':
      return polygon([
        [-k(0.88), -k(0.88)],
        [k(0.88), -k(0.88)],
        [k(0.88), k(0.88)],
        [-k(0.88), k(0.88)],
      ]);
    case 'diamond':
      return polygon([
        [0, -k(1.2)],
        [k(1.2), 0],
        [0, k(1.2)],
        [-k(1.2), 0],
      ]);
    case 'triangle':
      return regular(3, r * 1.3);
    case 'down':
      return regular(3, r * 1.3, Math.PI);
    case 'pentagon':
      return regular(5, r * 1.1);
    case 'hexagon':
      return regular(6, r * 1.08);
    case 'star':
      return starPoints(5, r * 1.35, r * 0.6);
    case 'sparkle':
      return starPoints(4, r * 1.35, r * 0.42);
    case 'plus': {
      const a = k(1.1);
      const b = k(0.38);
      return polygon([
        [-b, -a],
        [b, -a],
        [b, -b],
        [a, -b],
        [a, b],
        [b, b],
        [b, a],
        [-b, a],
        [-b, b],
        [-a, b],
        [-a, -b],
        [-b, -b],
      ]);
    }
    case 'cross': {
      // The plus turned 45 degrees.
      const a = r * 1.1;
      const b = r * 0.38;
      const pts = [
        [-b, -a],
        [b, -a],
        [b, -b],
        [a, -b],
        [a, b],
        [b, b],
        [b, a],
        [-b, a],
        [-b, b],
        [-a, b],
        [-a, -b],
        [-b, -b],
      ];
      const c = Math.SQRT1_2;
      return polygon(pts.map(([x, y]) => [c * (x - y), c * (x + y)]));
    }
    default:
      return `M${-r},0a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0Z`;
  }
};

/**
 * A solver's mark for an SVG chart: its shape at (x, y) in its color.
 *
 * @param {string} name   The solver.
 * @param {number} x      Center.
 * @param {number} y      Center.
 * @param {number} r      Size, as a circle radius.
 * @param {string} extra  More attributes, for example a class. Style an outline with CSS, since fill is set here.
 *
 * @return {string} An SVG <path>.
 */
const solverMark = (name, x, y, r = 5, extra = '') =>
  `<path d="${shapePath(solverShape(name), r)}" transform="translate(${round(x)} ${round(y)})" fill="${solverColor(name)}" ${extra}/>`;

/**
 * A small inline icon for HTML: legends, table rows, labels.
 *
 * @param {string} name The solver.
 * @param {number} size Pixel size.
 *
 * @return {string} An inline <svg>.
 */
const solverIcon = (name, size = 12) =>
  `<svg class="solverIcon" width="${size}" height="${size}" viewBox="-7 -7 14 14" aria-hidden="true"><path d="${shapePath(solverShape(name), 5)}" fill="${solverColor(name)}"/></svg>`;

export { IDENTITY, SHAPES, identity, shapePath, solverColor, solverIcon, solverMark, solverShape };
