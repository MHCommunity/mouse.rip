// The Bountiful Beanstalk calculator's rules as Markdown for agents, and its `.well-known/calculate` answer. The
// integration step registers both (see the registration note); nothing here is wired up yet.

import lootFile from '@/data/generated/beanstalk-loot.json';
import shops from '@/data/generated/shops.json';
import {
  AREAS,
  AREA_NAME,
  CHEESE_MULTIPLIER,
  FEATHER_MULTIPLIER,
  FLOORS,
  FLOOR_RULES,
  QUALITIES,
  QUALITY_MULTIPLIER,
  QUALITY_NAME,
  ROOM_NAME,
  ROOM_ITEM,
  TALL_VINE_COST,
  planRun,
  type Area,
  type Feather,
  type Quality,
  type RoomType,
} from '@/app/bountiful-beanstalk-calculator/calc';
import { beanstalkLoot, beanstalkRecipes, eggPrices } from '@/app/bountiful-beanstalk-calculator/data';
import { FABLED_FERTILIZER, ITEM_NAME, itemNameFor } from '@/lib/beanstalk-items';
import type { SetupLoot } from '@/types';
import { formatCount, formatNumber } from '@/utils';

const loot = () => beanstalkLoot(lootFile as { data_through: string; setups: SetupLoot[] });
const listFormat = new Intl.ListFormat('en', { type: 'conjunction' });
const table = (head: string[], rows: (string | number)[][]) =>
  [
    `| ${head.join(' | ')} |`,
    `| ${head.map(() => '---').join(' | ')} |`,
    ...rows.map((row) => `| ${row.join(' | ')} |`),
  ].join('\n');

/** The page's rules and reference tables, for the Markdown version of /bountiful-beanstalk-calculator. */
export function bountifulBeanstalkMarkdown(): string {
  const recipes = beanstalkRecipes(shops);
  const { mystery, dataThrough } = loot();
  const recipeRows = Object.entries(recipes)
    .filter(([type]) => ITEM_NAME[type])
    .map(([type, { plain, essence }]) => [
      ITEM_NAME[type],
      plain
        ? [
            `${formatNumber(plain.gold)} gold`,
            ...Object.entries(plain.items).map(([item, n]) => `${formatNumber(n)} ${itemNameFor(item, n)}`),
          ].join(', ')
        : '',
      essence ? `${essence.pieces} pieces with a Magic Essence` : '',
    ]);
  const prices = eggPrices(shops).map(
    (price) =>
      `${price.name}: ${price.costs.map((cost) => `${formatNumber(cost.quantity)} ${itemNameFor(cost.type, cost.quantity)}`).join(', ')}`,
  );
  const mysteryRows = FLOORS.filter((floor) => mystery[floor]).map((floor) => [
    AREA_NAME[floor],
    ...Object.values(ROOM_ITEM).map((item) => `${Math.round((mystery[floor]![item] ?? 0) * 100)}%`),
  ]);

  return [
    '## How a run works',
    [
      '- A Beanstalk zone is 20 hunts; the 20th meets Vinneus Stalkhome, who stays until caught and drops 20 Magic Beans and 1 Fabled Fertilizer. Each catch drops Magic Beans equal to the zone multiplier.',
      '- A castle room is 20 hunts (4 with Leaping Lavish Beanster). Each catch drops one of the room’s item times the loot multiplier.',
      '- Loot multiplier = room quality × cheese × embellishment × Condensed Creativity (2). Giant Chase catches and the giant drop twice that.',
      '- A catch makes noise equal to the loot multiplier. A miss makes room quality × embellishment noise (×4 more with Leaping Lavish Beanster).',
      '- At the end of a room with a full noise meter the giant wakes. The chase is 20 hunts; the 20th meets the giant, who stays until caught. One Golden Harp String moves the meter by 1.',
    ].join('\n'),
    '## Multipliers',
    table(
      ['Room or zone quality', 'Multiplier'],
      QUALITIES.map((quality) => [QUALITY_NAME[quality], `×${QUALITY_MULTIPLIER[quality]}`]),
    ),
    table(
      ['Cheese', 'Multiplier'],
      [
        ['Gouda, SUPER|brie+, and other standard cheese', '×1'],
        ...Object.entries(CHEESE_MULTIPLIER).map(([type, n]) => [ITEM_NAME[type] ?? type, `×${n}`]),
      ],
    ),
    `Golden Goose Feather: ×${FEATHER_MULTIPLIER.feather}, or ×${FEATHER_MULTIPLIER.quill} with the Golden Quill.`,
    '## Floors',
    table(
      ['Floor', 'Vine', 'Fabled Fertilizer for the vine', 'Max noise', 'Rooms', 'Giant drops'],
      FLOORS.map((floor) => {
        const rules = FLOOR_RULES[floor];
        return [
          AREA_NAME[floor],
          rules.vine,
          rules.vineCost,
          rules.maxNoise,
          listFormat.format(rules.rooms.map((room) => ROOM_NAME[room])),
          Object.entries(rules.giantLoot)
            .map(([item, n]) => `${formatNumber(n)} ${itemNameFor(item, n)}`)
            .join(', ') + (floor === 'great_hall' ? ', and 0 to 30 Fabled Fertilizer' : ''),
        ];
      }),
    ),
    `A Tall Vine takes ${TALL_VINE_COST} Fabled Fertilizer.`,
    '## Mystery rooms',
    `Share of Mystery room drops that are each item, from MHCT through ${dataThrough}:`,
    table(['Floor', ...Object.values(ROOM_ITEM).map((item) => ITEM_NAME[item])], mysteryRows),
    '## Cheese Shoppe',
    table(['Cheese', 'One piece', 'Magic Essence'], recipeRows),
    '## General Store',
    prices.map((line) => `- ${line}`).join('\n'),
  ].join('\n\n');
}

const QUERY_EXAMPLE =
  'area=great_hall&room=egg&quality=ultimate&cheese=royal_beanster_cheese&catch=45&boss=30&cc=1&feather=quill';

/** The `.well-known/calculate` example query and its instructions. */
export const BEANSTALK_CALCULATE_SPEC: [string, string] = [
  QUERY_EXAMPLE,
  'Choose area (beanstalk, dungeon, ballroom, great_hall), room (magic, lapis, ruby, harp, egg, mystery), quality (standard, super, extreme, ultimate), and cheese type. Enter catch, the share of hunts that catch a mouse, and boss, the catch rate on the giant or Vinneus, as percentages. cc=1 lights Condensed Creativity; feather is none, feather, or quill. Every room counts as the same type and quality, and the giant wakes when the meter fills.',
];

/** Lines answering a calculate query, or an error message when a value is out of range. */
export function bountifulBeanstalkCalculate(params: URLSearchParams): string[] {
  const area = (params.get('area') ?? 'beanstalk') as Area;
  const quality = (params.get('quality') ?? 'standard') as Quality;
  const feather = (params.get('feather') ?? 'none') as Feather;
  const room = (params.get('room') ?? 'magic') as RoomType;
  const catchRate = Number(params.get('catch') ?? 0);
  const bossRate = Number(params.get('boss') ?? catchRate);
  if (
    !AREAS.includes(area) ||
    !QUALITIES.includes(quality) ||
    !(feather in FEATHER_MULTIPLIER) ||
    !(room in ROOM_NAME)
  ) {
    throw new Error('Unknown area, room, quality, or feather.');
  }
  if (!(catchRate > 0 && catchRate <= 100 && bossRate > 0 && bossRate <= 100)) {
    throw new Error('catch and boss must be percentages above 0.');
  }
  const { extras, mystery } = loot();
  const plan = planRun({
    area,
    room,
    quality,
    cheese: params.get('cheese') ?? 'gouda_cheese',
    condensedCreativity: params.get('cc') === '1',
    feather: area === 'beanstalk' ? 'none' : feather,
    rooms: 0,
    essence: params.get('essence') !== '0',
    odds: { catch: catchRate / 100, attracted: 1 },
    boss: { attraction: 1, catchRate: bossRate / 100 },
    loot: { extras, mystery },
    recipes: beanstalkRecipes(shops),
  });
  const unit = area === 'beanstalk' ? 'zone' : 'run';
  const lines = [`${formatNumber(Math.ceil(plan.run.hunts.total))} hunts a ${unit}`];
  if (area !== 'beanstalk') lines.push(`${formatCount(plan.run.rooms, 'room')} before the giant wakes`);
  for (const [item, amount] of Object.entries(plan.net)) {
    if (Math.abs(amount) < 0.05 || !ITEM_NAME[item]) continue;
    lines.push(
      `${amount < 0 ? '−' : ''}${formatNumber(Math.round(Math.abs(amount) * 10) / 10)} ${itemNameFor(item, 2)} net a ${unit}`,
    );
  }
  const fertilizer = plan.net[FABLED_FERTILIZER] ?? 0;
  if (fertilizer > 0)
    lines.push(`${formatCount(Math.ceil(TALL_VINE_COST / fertilizer), unit)} to a Tall Vine from none`);
  return lines;
}
