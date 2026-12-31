// Copy for the Solvers tab, in the order it shows them. `key` is the
// solver's name in the data, except 'layouts' for the early layouts and bias tests and
// 'userscript' for tsitu's userscript.
//
// `kind` is one of KINDS, whose text is the tooltip on each card's label. `role` is only for solvers
// that aren't running anymore or never were; standing() works out the rest from the live shares.
export const KINDS = {
  Algorithm: 'Follows rules we wrote by hand. Some also check finished boards for a layout that comes up again.',
  'Trained model':
    'We choose what it pays attention to, like edges or crowding. Training on thousands of boards works out how much each one matters.',
};

export const SOLVER_NOTES = [
  {
    key: 'prior-1',
    name: 'prior-1',
    kind: 'Trained model',
    lead: 'Figures out every way the four shapes could still fit on the board, and gives more weight to the likelier ones.',
    points: [
      'Looks at how many spots a shape could fit, which edges it touches and how much it boxes in the others',
      'Remembers layouts from finished boards, like beta-1',
      'Trained on 6,923 boards',
    ],
  },
  {
    key: 'generator-1-plan',
    name: 'generator-1-plan',
    kind: 'Algorithm',
    lead: 'Plays out how we think the game builds a board: the hat first on Deluxe boards, then everything else in a random order.',
    points: [
      'Layouts that come up more often that way count for more, and so do ones from finished boards',
      'Once it’s down to 512 possible layouts, it plans ahead to save misses later on',
    ],
  },
  {
    key: 'prior-2-plan',
    name: 'prior-2-plan',
    kind: 'Trained model',
    lead: 'It’s prior-1 plus 41 more things it checks, like which way a shape faces and how close it is to the middle.',
    points: [
      'A few of those are just for the hat and Deluxe boards',
      'Plans ahead, like generator-1-plan',
      'Trained on 12,338 boards over 128 rounds',
    ],
  },
  {
    key: 'prior-all-1-plan',
    name: 'prior-all-1-plan',
    kind: 'Trained model',
    lead: 'Looks at more than any other solver here, checking 94 different things.',
    points: [
      'On top of what prior-2-plan uses, it checks the side of the board, diagonals, shape size, the game’s shape order and whether it’s the weekend',
      'Plans ahead too',
      'Trained on the same boards as prior-2-plan. We ran 512 rounds and the best was round 41',
    ],
  },
  {
    key: 'beta-1',
    name: 'beta-1',
    kind: 'Algorithm',
    lead: 'It’s uniform-2, but it remembers finished boards.',
    points: [
      'The game seems to pull from about 6,600 layouts for each set of four shapes, so some come up again',
      'If a layout we’ve seen still fits and there aren’t many other options left, it goes with that',
      'On 51 boards with a layout we’d already seen, it averaged 28.02 throws. uniform-2 took 32.37',
    ],
  },
  {
    key: 'uniform-2',
    name: 'uniform-2',
    kind: 'Algorithm',
    lead: 'Treats every layout that still fits as equally likely, and throws where the most of them overlap.',
    points: [
      'Checks a random sample when there are too many to count',
      'Skips the 11th column, since no finished board has had a shape there',
      'Until Dec 13, hunters on these boards were shown the extension’s own picks instead',
    ],
  },
  {
    key: 'planner-1',
    name: 'planner-1',
    kind: 'Trained model',
    lead: 'It’s prior-1 with planning ahead added, so we can see how much the planning helps.',
  },
  {
    key: 'prior-all-1',
    name: 'prior-all-1',
    kind: 'Trained model',
    lead: 'It’s prior-all-1-plan without the planning. It always throws at the most likely tile.',
  },
  {
    key: 'uniform-1',
    name: 'uniform-1',
    kind: 'Algorithm',
    role: 'Retired',
    lead: 'The first one, copied from the solver built into MouseHunt Improved.',
    points: [
      'Works like uniform-2, except it thought shapes could be in the 11th column',
      'Averaged 32.33 throws over 240 replayed games. uniform-2 took 31.50',
    ],
  },
  {
    key: 'layouts',
    name: 'layouts-1 to 3, bias-1 to 2',
    kind: 'Algorithm',
    role: 'Retired',
    lead: 'Early tests for hunters who turned on the extension’s beta flag.',
    points: [
      'The layouts solvers remembered finished boards. layouts-3 is what runs today as beta-1',
      'The bias solvers guessed that bigger shapes go first, which didn’t help over 1,000 replayed games',
    ],
  },
  {
    key: 'userscript',
    name: 'tsitu’s userscript',
    kind: 'Algorithm',
    role: 'For comparison',
    lead: 'tsitu’s Snowball Showdown Helper, rebuilt here so we can compare its picks with ours.',
    points: [
      'Slides each shape around the board. A spot over a miss scores nothing, and a spot over hits scores way more',
      'Scores each shape on its own, so it never checks that all four fit together, and it still counts the 11th column',
      'Its picks show up next to every game on the Boards tab',
    ],
  },
];

/**
 * Where a solver stands now, such as "Default, gets 85% of new boards".
 *
 * @param {Object}      note An entry from SOLVER_NOTES.
 * @param {Object|null} now  The current {regular, weights}, with each solver's share out of 100.
 *
 * @return {string} The label.
 */
export const standing = ({ key, role }, now) => {
  if (role) return role;
  const share = now?.weights[key];
  if (!share) return 'Replays only';
  return key === now.regular ? `Default, gets ${share}% of new boards` : `Gets ${share}% of new boards`;
};

const ENTRIES = new Set(SOLVER_NOTES.map((n) => n.key));

/**
 * The link to a solver's entry on the Solvers tab, or null when it has none.
 *
 * @param {string} name A solver name as it appears in the data.
 *
 * @return {string|null} A hash such as '#solver-prior-1'.
 */
export const solverHref = (name) => {
  const key = /^(layouts|bias)-/.test(name) ? 'layouts' : name;
  return ENTRIES.has(key) ? '#solver-' + key : null;
};

/**
 * Wrap HTML in a link to the solver's entry, when it has one.
 *
 * @param {string} name  The solver.
 * @param {string} inner The markup to wrap: its icon and name.
 *
 * @return {string} HTML.
 */
export const solverLink = (name, inner) => {
  const href = solverHref(name);
  return href ? `<a class="solverLink" href="${href}">${inner}</a>` : inner;
};
