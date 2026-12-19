/** A runnable example and the input contract beside every calculation. */
export const calculators = new Map<string, [string, string]>([
  [
    'catch-rate-estimator',
    [
      'location=meadow&cheese=cheddar_cheese&type=physical&power=1000&luck=10',
      'Use location and cheese game types, optional stage, and either total type, power, and luck or weapon and base types. Equipped setups can include charm, and count Golden Shield unless gs=0. Totals already include every bonus.',
    ],
  ],
  [
    'best-setup',
    [
      'location=meadow&cheese=cheddar_cheese&weapons=acronym_weapon,hot_tub_weapon&bases=rift_base',
      'Supply location, cheese, and up to ten comma-separated weapon and base types each. Optionally supply stage and charm. Ranked by catch rate among the supplied gear.',
    ],
  ],
  ['minlucks', ['mouse=acolyte', 'Supply the mouse type, page slug, or name. Thresholds apply after attraction.']],
  [
    'map-planner',
    [
      'mice=acolyte,glazed',
      'Supply up to ten comma-separated mouse types or names. Plans use recorded attraction rates and assume successful catches.',
    ],
  ],
  [
    'rank-up-calculator',
    [
      'wisdom=4500&perhunt=25',
      'Supply exact wisdom and optionally average wisdom per hunt (perhunt) and a higher target title id.',
    ],
  ],
  [
    'valour-rift-floors',
    ['floor=17', 'Enter the current floor (1–9999999) to see the next eight floors and next Eclipse.'],
  ],
  [
    'essence-calculator',
    [
      'amounts=27,0,0,0,0,0,0,0,0',
      'Enter nine whole amounts from Aleth through Icuri. Assumes enough Essence Prisms to craft everything.',
    ],
  ],
  [
    'queso-pump-calculator',
    [
      'nachore=300&level=5',
      'Supply target Nachore and pump level (1–10). Assumes every hunt catches, without pump bonuses or Magic Essence.',
    ],
  ],
  [
    'moussu-picchu-calculator',
    [
      'dragonvine=30',
      'Supply the number of Dragonvine Cheese to craft. Compare vine requirements with and without Magic Essence.',
    ],
  ],
  [
    'furoma-rift-calculator',
    ['level=6', 'Supply battery level (1–10) for the full charge and that level’s repair cost.'],
  ],
  [
    'bristle-woods-sand-calculator',
    ['sand=43&catch=80', 'Supply remaining sand and expected catches per 100 hunts to estimate hunts to drain it.'],
  ],
  [
    'fort-rox-calculator',
    [
      'order=wall,ballista,cannon',
      'List upgrades from a new fort in purchase order, separated by commas. Repeat wall, ballista, cannon, or moat for higher levels.',
    ],
  ],
  [
    'floating-islands-calculator',
    [
      'tiles=glass,ore,curd,shrine&catch=85&boss=65&resource=60',
      'Choose four tiles (-, glass, ore, curd, cache, pirates, shrine). Pass catch, boss catch, and resource catch percentages. Low altitude, 75 hunts, no Bottled Wind.',
    ],
  ],
]);
