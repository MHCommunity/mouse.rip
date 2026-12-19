/** A runnable example and the input contract beside every calculation. */
export const calculators = new Map<string, [string, string]>([
  [
    'catch-rate-estimator',
    [
      'location=meadow&cheese=cheddar_cheese&type=physical&power=1000&luck=10',
      'Enter the game types for location and cheese. Stage is optional. For total stats, enter power type, power, and luck with all bonuses included. For gear, enter weapon and base types and an optional charm. Gear includes the Lucky Golden Shield unless gs=0.',
    ],
  ],
  [
    'best-setup',
    [
      'location=meadow&cheese=cheddar_cheese&weapons=acronym_weapon,hot_tub_weapon&bases=rift_base',
      'Enter location and cheese, then list up to ten weapon types and ten base types, separated by commas. Stage and charm are optional. Results rank your setups by catch rate.',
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
      'Enter your exact wisdom. Add your average wisdom per hunt (perhunt) to estimate hunts. Set target to choose a higher title by ID.',
    ],
  ],
  [
    'valour-rift-floors',
    ['floor=17', 'Enter your floor (1–9,999,999) to see that floor, the next seven, and the next Eclipse.'],
  ],
  [
    'essence-calculator',
    [
      'amounts=27,0,0,0,0,0,0,0,0',
      'Enter nine whole numbers in order from Aleth through Icuri. The estimate assumes you have enough Essence Prisms to craft everything.',
    ],
  ],
  [
    'queso-pump-calculator',
    [
      'nachore=300&level=5',
      'Enter your Nachore goal and pump level (1–10). The estimate assumes a catch on every hunt and excludes pump bonuses and Magic Essence.',
    ],
  ],
  [
    'moussu-picchu-calculator',
    [
      'dragonvine=30',
      'Enter how many pieces of Dragonvine Cheese you want to craft. Compare vine requirements with and without Magic Essence.',
    ],
  ],
  [
    'furoma-rift-calculator',
    ['level=6', 'Supply battery level (1–10) for the full charge and that level’s repair cost.'],
  ],
  [
    'bristle-woods-sand-calculator',
    [
      'sand=43&catch=80',
      'Enter the remaining Time Sand and expected catches per 100 hunts (1–100) to estimate the hunts needed to drain the sand.',
    ],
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
      'Choose four tiles (-, glass, ore, curd, cache, pirates, shrine). Enter catch, boss, and resource rates as percentages. The resource rate cannot exceed the overall catch rate. The simulation runs for 75 hunts at low altitude without Bottled Wind.',
    ],
  ],
]);
