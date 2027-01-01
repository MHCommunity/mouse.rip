/**
 * The Hunting mechanics page (/reference/mechanics) and its Markdown version, from one source. The worked examples
 * run through the catch rate engine, so the numbers on the page are the ones the estimator gives.
 *
 * Text can hold Markdown links, `[text](/path)`. The page turns them into links; the Markdown keeps them.
 */

import { AURAS, CODEXES } from './catch-rate/bonuses';
import { buildCatalog, type Catalog, type RawCatchRateData } from './catch-rate/data';
import { attractionRate, catchRate, minluck, trapStats, type Setup, type Trap } from './catch-rate/engine';
import { RIFT_BASES } from './catch-rate/special';
import { powerTypeLabel } from './power-types';
import { typeSlug } from './game-data-files';

export type Block =
  | { kind: 'p'; text: string }
  | { kind: 'h3'; text: string }
  | { kind: 'formula'; text: string }
  | { kind: 'list'; items: string[] }
  | { kind: 'table'; head: string[]; rows: string[][]; numeric?: number[] }
  /** A link to a tool, at the end of a section. */
  | { kind: 'action'; text: string; href: string };

export interface MechanicsSection {
  title: string;
  blocks: Block[];
  /** Shown beside the next half section on wide screens. */
  half?: boolean;
}

const number = (value: number) => value.toLocaleString('en-US');
const percent = (fraction: number, digits = 1) =>
  (Math.round(fraction * 100 * 10 ** digits) / 10 ** digits).toLocaleString('en-US') + '%';
const list = (parts: string[]) => new Intl.ListFormat('en', { style: 'long', type: 'conjunction' }).format(parts);
const itemLink = (type: string, name: string) => `[${name}](/items/${typeSlug(type)})`;
const mouseLink = (type: string, name: string) => `[${name.replace(/ Mouse$/, '')}](/mice/${typeSlug(type)})`;
const article = (word: string) => (/^[AEIOU]/.test(word) ? 'an ' : 'a ') + word;
/** "+5", "−1", or "0", with a real minus sign. */
const signed = (value: number) => (value > 0 ? '+' + value : value < 0 ? '−' + -value : '0');

const STANDARD_CHEESES = [
  ['cheddar_cheese', 'Cheddar'],
  ['marble_cheese', 'Marble'],
  ['swiss_cheese', 'Swiss'],
  ['brie_cheese', 'Brie'],
  ['gouda_cheese', 'Gouda'],
  ['super_brie_cheese', 'SUPER|brie+'],
] as const;

const FRESHNESS = [
  'Über Stale (−6)',
  'Ultimately Stale (−5)',
  'Insanely Stale (−4)',
  'Extremely Stale (−3)',
  'Very Stale (−2)',
  'Stale (−1)',
  'No Effect (0)',
  'Fresh (+1)',
  'Very Fresh (+2)',
  'Extremely Fresh (+3)',
  'Insanely Fresh (+4)',
  'Ultimately Fresh (+5)',
  'Über Fresh (+6)',
];

/** The example setups. Plain trap pieces from the shops, then a Rift set from the Rift shops. */
const PLAIN = { weapon: 'mouse_deathbot_weapon', base: 'stone_base', charm: 'power_trinket' };
const RIFT = { weapon: 'biomolecular_reatomizer_weapon', base: 'clockwork_base', charm: 'rift_power_trinket' };
/** Example mice, easiest first. Glazy is in every sample list on the site. */
const SAMPLE_MICE = ['glazed', 'relic_hunter', 'abominable_snow', 'rift_acolyte', 'dragon', 'mythweaver'];
const LUCK_CHARMS = ['luck_trinket', 'super_luck_trinket', 'extreme_luck_trinket', 'ultimate_luck_trinket'];

function setup(pieces: { weapon: string; base: string; charm: string }, extra: Partial<Setup> = {}): Setup {
  return {
    location: 'meadow',
    stage: '-',
    cheese: 'gouda_cheese',
    goldenShield: false,
    riftstalker: false,
    bonusPower: 0,
    bonusLuck: 0,
    extras: {},
    ...pieces,
    ...extra,
  };
}

function required<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error('Hunting mechanics: missing ' + what);
  return value;
}

export function mechanicsSections(raw: RawCatchRateData): MechanicsSection[] {
  const catalog: Catalog = buildCatalog(raw);
  const item = (kind: 'weapons' | 'bases' | 'charms', type: string) =>
    required(catalog[kind].get(type), kind + ' ' + type);
  const trap = (s: Setup): Trap => required(trapStats(s, catalog), 'trap totals');

  const plain = {
    weapon: item('weapons', PLAIN.weapon),
    base: item('bases', PLAIN.base),
    charm: item('charms', PLAIN.charm),
  };
  const plainTrap = trap(setup(PLAIN));
  const plainRaw = plain.weapon.power + plain.base.power + plain.charm.power;
  const plainBonus = plain.weapon.bonus + plain.base.bonus + plain.charm.bonus;

  const rift = {
    weapon: item('weapons', RIFT.weapon),
    base: item('bases', RIFT.base),
    charm: item('charms', RIFT.charm),
  };
  const riftTrap = trap(setup(RIFT, { location: 'rift_bristle_woods' }));
  const stalkerTrap = trap(setup(RIFT, { location: 'rift_bristle_woods', riftstalker: true }));
  const shieldTrap = trap(setup(RIFT, { location: 'rift_bristle_woods', goldenShield: true, bonuses: ['chrome'] }));
  const riftRaw = rift.weapon.power + rift.base.power + rift.charm.power;
  const riftGear = rift.weapon.bonus + rift.base.bonus + rift.charm.bonus;

  const snow = required(catalog.mice.get('abominable_snow'), 'Abominable Snow');
  const snowE = (snow.effectiveness.physical ?? 0) / 100;
  const snowRate = catchRate(snowE, plainTrap.power, plainTrap.luck, snow.power);
  const snowLuckTerm = 2 * Math.floor(Math.min(snowE, 1.4) * plainTrap.luck) ** 2;
  const snowMinluck = required(minluck(snowE, snow.power), 'Abominable Snow minluck');

  const dragon = required(catalog.mice.get('dragon'), 'Dragon');
  const dragonE = (dragon.effectiveness.draconic ?? 0) / 100;

  const gouda = attractionRate('gouda_cheese', 20);

  const sampleRows = SAMPLE_MICE.map((type) => {
    const mouse = required(catalog.mice.get(type), type);
    const best = Math.max(...Object.values(mouse.effectiveness).map((value) => value ?? 0));
    const entries = Object.entries(mouse.effectiveness);
    const types = entries.filter(([, value]) => value === best).map(([name]) => powerTypeLabel(name));
    const others = entries.filter(([, value]) => value !== best).map(([name]) => powerTypeLabel(name));
    const described = !others.length ? 'All types' : others.length <= 2 ? 'All but ' + list(others) : list(types);
    return [
      mouseLink(type, mouse.name),
      number(mouse.power),
      described,
      number(best) + '%',
      String(required(minluck(best / 100, mouse.power), type + ' minluck')),
    ];
  });

  const auraRows = [...AURAS, ...CODEXES.filter((codex) => !codex.id.startsWith('motif-'))].map((bonus) => [
    // Aura names in bonuses.ts leave out the word, except the Millenniaura, which is already one.
    AURAS.includes(bonus) && !bonus.name.endsWith('aura') ? bonus.name + ' Aura' : bonus.name,
    bonus.luck ? signed(bonus.luck) : '',
    bonus.power ? signed(bonus.power) + '%' : '',
    [
      bonus.type ? `With ${article(powerTypeLabel(bonus.type))} trap` : '',
      bonus.locations ? 'In the Labyrinth and Zokor' : '',
    ]
      .filter(Boolean)
      .join(', ') || 'Anywhere',
  ]);

  const riftBases = [...RIFT_BASES].flatMap((type) => {
    const base = catalog.bases.get(type);
    return base ? [base.name] : [];
  });

  return [
    {
      title: 'What happens on a hunt?',
      blocks: [
        {
          kind: 'p',
          text: 'Suppose you attract a mouse on 90% of hunts and catch 80% of the mice that turn up. Over 100 hunts, expect about 90 visits, 72 catches, and 18 escapes. The remaining 10 hunts have no visitor.',
        },
        {
          kind: 'p',
          text: 'On each hunt, your cheese and your trap’s attraction bonus decide whether a mouse turns up, and the location, stage, cheese, and sometimes your charm decide which one. If one does, your trap’s power and luck against that mouse’s power and power type decide whether you catch it. If none does, your cheese can go stale.',
        },
        { kind: 'action', text: 'Try a setup', href: '/catch-rate-estimator' },
      ],
    },
    {
      title: 'Cheese and attraction',
      half: true,
      blocks: [
        {
          kind: 'p',
          text: 'Each cheese has a base attraction rate. Your trap’s attraction bonus, the sum of the weapon’s, base’s, and charm’s, takes away that share of the hunts that would attract nothing:',
        },
        { kind: 'formula', text: 'Attraction rate = A + B × (1 − A)' },
        {
          kind: 'p',
          text: `A is the cheese’s base rate and B is the attraction bonus. With Gouda, a 20% bonus turns two of the 10 empty hunts in 100 into visits, so the rate rises from 90% to ${percent(gouda, 0)}, not to 110%.`,
        },
        {
          kind: 'table',
          head: ['Cheese', 'Base rate', 'With a 20% bonus'],
          numeric: [1, 2],
          rows: STANDARD_CHEESES.map(([type, name]) => [
            itemLink(type, name),
            percent(attractionRate(type, 0), 0),
            percent(attractionRate(type, 20), 0),
          ]),
        },
        {
          kind: 'p',
          text: 'Cheese a location doesn’t use attracts nothing there. Hunters at Recruit and below attract a mouse on every hunt.',
        },
        {
          kind: 'p',
          text: 'A mouse’s share of attractions excludes empty hunts. Multiply it by the chance of attracting anything for visits per hunt, then by the catch chance per visit for catches per hunt.',
        },
        { kind: 'action', text: 'Look up a cheese', href: '/items/type/bait' },
      ],
    },
    {
      title: 'Freshness',
      half: true,
      blocks: [
        {
          kind: 'p',
          text: 'Freshness, or cheese effect, sets the chance that your bait goes stale on a hunt that attracts nothing. Add the weapon’s, base’s, and charm’s freshness together. The total runs from −6 to +6:',
        },
        { kind: 'list', items: FRESHNESS },
        {
          kind: 'p',
          text: `A ${plain.weapon.name} (${signed(plain.weapon.freshness)}) on a ${plain.base.name} (${signed(plain.base.freshness)}) with a ${plain.charm.name} (${signed(plain.charm.freshness)}) has no effect. Only the cheese you have armed can go stale, and stale cheese becomes a [Stale Cheese](/items/stale-cheese-craft-item) crafting item. A trap that attracts more often goes stale less often too.`,
        },
        {
          kind: 'p',
          text: 'The catch rate estimator leaves cheese loss out of its numbers.',
        },
      ],
    },
    {
      title: 'How total power is built',
      blocks: [
        {
          kind: 'p',
          text: 'Add up the power of the weapon, base, and charm, plus any flat power from the location. Then add up every power bonus and multiply. The game rounds up.',
        },
        { kind: 'formula', text: 'Total power = ⌈(weapon + base + charm + extra) × (1 + power bonus ÷ 100)⌉' },
        {
          kind: 'table',
          head: ['Part', 'Power', 'Power bonus', 'Luck'],
          numeric: [1, 2, 3],
          rows: [
            [
              itemLink(plain.weapon.type, plain.weapon.name),
              number(plain.weapon.power),
              plain.weapon.bonus + '%',
              String(plain.weapon.luck),
            ],
            [
              itemLink(plain.base.type, plain.base.name),
              number(plain.base.power),
              plain.base.bonus + '%',
              String(plain.base.luck),
            ],
            [
              itemLink(plain.charm.type, plain.charm.name),
              number(plain.charm.power),
              plain.charm.bonus + '%',
              String(plain.charm.luck),
            ],
            ['Total', number(plainRaw), plainBonus + '%', String(plainTrap.luck)],
          ],
        },
        {
          kind: 'p',
          text: `${number(plainRaw)} × ${(1 + plainBonus / 100).toFixed(2)} = ${number(plainTrap.power)} power. The bonus multiplies the whole trap’s power, so a power bonus is worth more on a stronger weapon.`,
        },
        {
          kind: 'p',
          text: 'These add to the power bonus before it multiplies:',
        },
        {
          kind: 'list',
          items: [
            'The power bonus on your weapon, base, and charm.',
            'Auras such as the Lightning Aura, and the Folklore Motif-Index codexes, which add 20% while a trap of their power type is armed.',
            'The Rift set bonus, below.',
            'Empowered Brie and Empowered SUPER|brie+, which add 20%.',
            'Location effects, such as the Seasonal Base in the Seasonal Garden. [Trap special effects](/trap-special-effects) lists them by location.',
          ],
        },
        {
          kind: 'p',
          text: 'Some location effects add flat power instead, which the bonus then multiplies. The Depth Charge Base adds 1,000 power in the Sunken City while you’re diving, and the Soap Charm adds 5,000 in the Toxic Spill.',
        },
      ],
    },
    {
      title: 'The Rift set bonus',
      half: true,
      blocks: [
        {
          kind: 'p',
          text: 'Arm two pieces of Rift equipment for a 20% power bonus, and all three for 5 more luck as well. The [Riftstalker Codex](/items/rift-luck-codex-stat-item) doubles both, to 40% and 10 luck. Rift weapons, the Rift bases, and any charm with Rift in its name count, along with a few others such as the Cherry and Gnarled Charms.',
        },
        {
          kind: 'p',
          text: `For example, a ${itemLink(rift.weapon.type, rift.weapon.name)} (${number(rift.weapon.power)} power, ${rift.weapon.bonus}%), a ${itemLink(rift.base.type, rift.base.name)} (${number(rift.base.power)}, ${rift.base.bonus}%, ${rift.base.luck} luck), and a ${itemLink(rift.charm.type, rift.charm.name)} (${number(rift.charm.power)}, ${rift.charm.bonus}%) add up to ${number(riftRaw)} power and a ${riftGear}% bonus. The set adds 20%, so the trap has ${number(riftRaw)} × ${(1 + riftTrap.powerBonus / 100).toFixed(2)} = ${number(riftTrap.power)} power and ${riftTrap.luck} luck. With the Riftstalker Codex it has ${number(stalkerTrap.power)} power and ${stalkerTrap.luck} luck.`,
        },
        { kind: 'p', text: `The Rift bases are the ${list(riftBases)}.` },
        { kind: 'action', text: 'Compare Rift setups', href: '/best-setup' },
      ],
    },
    {
      title: 'Luck',
      half: true,
      blocks: [
        {
          kind: 'p',
          text: 'Luck adds up plainly: the weapon, base, and charm, then every luck bonus on top. The power bonus doesn’t multiply it.',
        },
        {
          kind: 'list',
          items: [
            'The Lucky Golden Shield adds 7 luck anywhere.',
            'The Chrome and Slayer Auras from treasure chests add 5 each. [Treasure maps](/guides/treasure-maps) explains where they come from.',
            'Each Folklore Motif-Index luck codex adds 5 while a trap of its power type is armed.',
            'The Rift set adds 5 with three pieces, or 10 with the Riftstalker Codex.',
            `Luck charms add ${list(LUCK_CHARMS.map((type) => String(item('charms', type).luck)))}: the ${list(LUCK_CHARMS.map((type) => item('charms', type).name))}.`,
          ],
        },
        {
          kind: 'p',
          text: `The Rift trap above has ${riftTrap.luck} luck. With the Lucky Golden Shield and the Chrome Aura it has ${shieldTrap.luck}.`,
        },
        { kind: 'h3', text: 'Ultimate Charm' },
        {
          kind: 'p',
          text: 'The [Ultimate Charm](/items/ultimate-trinket) catches every mouse it attracts, whatever your power and luck. A few mice can’t be caught until an area’s own rules allow it, and the charm doesn’t change those.',
        },
      ],
    },
    {
      title: 'Auras and codexes',
      blocks: [
        {
          kind: 'p',
          text: 'These bonuses come from items in your inventory or from events, not from your trap. The Folklore Motif-Index codexes, one power and one luck volume for each power type, add 20% power bonus or 5 luck while a trap of that type is armed.',
        },
        { kind: 'table', head: ['Bonus', 'Luck', 'Power bonus', 'Applies'], numeric: [1, 2], rows: auraRows },
      ],
    },
    {
      title: 'Mouse power and power types',
      blocks: [
        {
          kind: 'p',
          text: `Every mouse has a power, which your trap has to overcome, and an effectiveness for each [power type](/reference/power-types). Effective power is your trap’s power multiplied by that effectiveness. At 0% the trap can’t catch the mouse at all. Boss mice often take one type at a high effectiveness. In the estimator’s data, the ${dragon.name} takes only Draconic, at ${number(dragonE * 100)}%, so 5,000 Draconic power counts as ${number(5000 * dragonE)} against its ${number(dragon.power)} power.`,
        },
        {
          kind: 'table',
          head: ['Mouse', 'Power', 'Best power types', 'Effectiveness', 'Minluck'],
          numeric: [1, 3, 4],
          rows: sampleRows,
        },
        { kind: 'action', text: 'Check minluck by mouse', href: '/minlucks' },
      ],
    },
    {
      title: 'Catch rate',
      half: true,
      blocks: [
        { kind: 'p', text: 'The standard formula, capped at 100%:' },
        { kind: 'formula', text: 'Catch rate = (E × P + 2 × ⌊min(E, 1.4) × L⌋²) ÷ (E × P + M)' },
        {
          kind: 'p',
          text: 'E is the effectiveness, P is trap power, L is trap luck, and M is the mouse’s power. ⌊ ⌋ means round down. Luck only counts effectiveness up to 140%, so a strong match helps your power more than your luck.',
        },
        {
          kind: 'p',
          text: `For example, the ${plain.weapon.name} trap above (${number(plainTrap.power)} power, ${plainTrap.luck} luck, ${powerTypeLabel(plainTrap.powerType)}) against an ${mouseLink(snow.type, snow.name)} (${number(snow.power)} power, ${number(snowE * 100)}%): (${number(plainTrap.power)} + ${number(snowLuckTerm)}) ÷ (${number(plainTrap.power)} + ${number(snow.power)}) = ${percent(snowRate)}. The Rift trap can’t catch it at all, because Rift is 0% against the Abominable Snow.`,
        },
      ],
    },
    {
      title: 'Minluck',
      half: true,
      blocks: [
        {
          kind: 'p',
          text: 'Once the luck part of the formula, 2 × ⌊min(E, 1.4) × L⌋², reaches the mouse’s power, the top of the fraction is at least the bottom, whatever your power. That’s the minluck for that power type. It guarantees the catch only if the mouse is catchable.',
        },
        { kind: 'formula', text: 'Minluck = ⌈⌈√(M ÷ 2)⌉ ÷ min(E, 1.4)⌉' },
        {
          kind: 'p',
          text: `For the Abominable Snow: √(${number(snow.power)} ÷ 2) is about ${Math.sqrt(snow.power / 2).toFixed(1)}, so its minluck is ${snowMinluck} with any type at 100%. Above 140% effectiveness, minluck stops falling. Special encounters, such as bosses with their own rules, can change this.`,
        },
      ],
    },
    {
      title: 'Special rules',
      blocks: [
        {
          kind: 'list',
          items: [
            'Some traps catch a share of mice whatever the catch rate. [Zugzwang’s Ultimate Move](/items/zugzwang-ultimate-move-weapon) catches half the mice that escape it in Zugzwang’s Tower and the Seasonal Garden, and the anniversary traps catch 10% of them.',
            'Some areas change the mouse instead of the trap. In Fort Rox, the weremice and cosmic mice are twice as strong until the Ballista and Cannon are built, and the Heart of the Meteor weakens as its width falls.',
            'Even an Ultimate Charm can’t catch the [Absolute Acolyte](/mice/rift-acolyte) with sand left or the [Warmonger](/mice/desert-boss) with guards left.',
          ],
        },
        {
          kind: 'p',
          text: 'The [catch rate estimator](/catch-rate-estimator) applies these rules, the location effects, and the bonuses above. Enter what your camp shows, and it works out any bonus it couldn’t account for.',
        },
      ],
    },
  ];
}

/** Turn `[text](href)` into text and links, for the page. */
export function inlineParts(text: string): (string | { text: string; href: string })[] {
  const parts: (string | { text: string; href: string })[] = [];
  let last = 0;
  for (const match of text.matchAll(/\[([^\]]+)\]\(([^)\s]+)\)/g)) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    parts.push({ text: match[1], href: match[2] });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

// A pipe in a name, as in SUPER|brie+, would end a Markdown table cell.
const cell = (text: string) => text.replaceAll('|', '\\|');

function blockMarkdown(block: Block): string {
  switch (block.kind) {
    case 'p':
      return block.text;
    case 'h3':
      return '### ' + block.text;
    case 'formula':
      return '```text\n' + block.text + '\n```';
    case 'list':
      return block.items.map((entry) => '- ' + entry).join('\n');
    case 'table':
      return [
        '| ' + block.head.map(cell).join(' | ') + ' |',
        '| ' + block.head.map((_, i) => (block.numeric?.includes(i) ? '---:' : '---')).join(' | ') + ' |',
        ...block.rows.map((row) => '| ' + row.map((value) => cell(value || ' ')).join(' | ') + ' |'),
      ].join('\n');
    case 'action':
      return `[${block.text}](${block.href})`;
  }
}

export const MECHANICS_SOURCES =
  '*The catch formula is the community’s (mmalks, 2020), with the 140% luck cap HitGrab confirmed in May 2020. Attraction, freshness, power bonus, luck, auras, and codexes follow the MHWiki pages on [Attraction Rate](https://mhwiki.hitgrab.com/wiki/index.php/Attraction_Rate), [Attraction Bonus](https://mhwiki.hitgrab.com/wiki/index.php/Attraction_Bonus), [Cheese Effect](https://mhwiki.hitgrab.com/wiki/index.php/Cheese_Effect), [Power Bonus](https://mhwiki.hitgrab.com/wiki/index.php/Power_Bonus), [Luck](https://mhwiki.hitgrab.com/wiki/index.php/Luck), [Aura](https://mhwiki.hitgrab.com/wiki/index.php/Aura), and [Codex](https://mhwiki.hitgrab.com/wiki/index.php/Riftstalker_Codex). Item and mouse stats come from the game data the [catch rate estimator](/catch-rate-estimator) uses.*';

/** The page as Markdown, for /reference/mechanics.md. */
export function mechanicsMarkdown(sections: MechanicsSection[]): string {
  return [
    ...sections.map((section) => '## ' + section.title + '\n\n' + section.blocks.map(blockMarkdown).join('\n\n')),
    '---',
    MECHANICS_SOURCES,
  ].join('\n\n');
}
