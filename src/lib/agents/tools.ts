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
      'Supply up to 40 comma-separated mouse types or names. Plans use recorded attraction rates and assume successful catches.',
    ],
  ],
  [
    'rank-up-calculator',
    [
      'wisdom=4500&perhunt=25',
      'Enter your exact wisdom. Add your average wisdom per hunt (perhunt) to estimate hunts. Set target to choose a higher title by ID. Add a trap as the catch rate estimator takes it (weapon, base, and an optional charm, or type, power, and luck) to list the best places to earn wisdom with it. Stages with only one mouse, such as bosses, are left out unless you add bosses=1.',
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
  [
    'valour-rift-simulator',
    [
      'speed=10&sync=7&siphon=5&umbra=1&ssi=1&sste=1&fire=all&ultimate=all',
      'Enter Speed (1–10), Sync (1–7), and Siphon (1–5). Flags umbra, ssi (Super Siphon), and sste (String Stepping) take 1 or 0. Set fire and ultimate to when you use Champion’s Fire (off, eclipse, all) and Ultimate Charms (none, eclipse, all). Give Rift power and luck unless ultimate=all. Optional: step to continue a run, hunts left, and retreat floor.',
    ],
  ],
  [
    'fiery-warpath-calculator',
    [
      'wave=1&catch=80',
      'Enter a wave (1–3) and a catch rate (1–100) for the mouse you target. Assumes every hunt attracts a mouse, spread evenly over the wave’s groups.',
    ],
  ],
  [
    'sunken-city-calculator',
    [
      'canisters=200&catch=85&charm=water_jet_trinket',
      'Enter Oxygen Canisters (10 or more), a catch rate (1–100), and an optional charm type (a Water Jet, anchor, or Oxygen Burst charm). Assumes every hunt attracts a mouse and no canisters are found.',
    ],
  ],
  [
    'bountiful-beanstalk-calculator',
    [
      'area=great_hall&room=egg&quality=ultimate&cheese=royal_beanster_cheese&catch=45&boss=30&cc=1&feather=quill',
      'Choose area (beanstalk, dungeon, ballroom, great_hall), room (magic, lapis, ruby, harp, egg, mystery), quality (standard, super, extreme, ultimate), and cheese type. Enter catch, the share of hunts that catch a mouse, and boss, the catch rate on the giant or Vinneus, as percentages. cc=1 lights Condensed Creativity; feather is none, feather, or quill. Every room counts as the same type and quality, and the giant wakes when the meter fills.',
    ],
  ],
  [
    'item-farming-planner',
    [
      'item=ancient-relic-collectible&quantity=20&type=arcane&power=20000&luck=40',
      'Enter the item page slug as item and how many you need as quantity (default 10). Enter the trap as the catch rate estimator does: type, power, and luck, or weapon, base, and an optional charm. Add charms=mine to skip spots that need another charm.',
    ],
  ],
  [
    'cheese-cost-calculator',
    [
      'cheese=runic_cheese&quantity=10&title=baron_baroness',
      'Give a cheese’s item type, the pieces wanted, and optionally your title ID and the item types you already have (free, comma-separated). Totals use shop prices; the calculator page adds Markethunt prices.',
    ],
  ],
]);
