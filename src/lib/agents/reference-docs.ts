import { formatCount, formatNumber } from '@/utils';
import { getAllGameItems, getAllMiceGroups, getMiceForGroup, mouseSlug } from '../game-data';
import { classificationName } from '../item-classifications';
import { getItemSources, partText, shopLink } from '../item-sources';
import { LOCATION_ALIASES } from '../map-plan';
import { powerTypeLabel, type PowerType } from '../power-types';
import { powerPages } from '../reference';
import { powerTypeMice, powerTypeMouseCount, powerTypePlaces, trapEntries } from '../reference-entries';
import { getTitles } from '../site-data';
import { springEggs } from '../spring-eggs';
import { currencyEntries } from '@/app/reference/directory-data';
import { itemLink, join, link, list, listFormat, table } from './markdown';

/** Weapons and bases by the rank that unlocks them, one table per rank, as on Trap progression. */
export function trapTables(power?: PowerType, heading = '##') {
  const entries = trapEntries(power);
  const ranks = [...getTitles().map((t) => t.name), 'Rank unlisted'];
  return ranks
    .map((rank) => {
      const rows = entries.filter((entry) => entry.group === rank);
      return rows.length
        ? heading +
            ' ' +
            rank +
            '\n\n' +
            table(
              [
                power ? 'Weapon' : 'Weapon or base',
                ...(power ? [] : ['Power type']),
                'Power',
                'Luck',
                'Power bonus',
                'Requirement',
                'Where to get it',
              ],
              rows.map((entry) => [
                link(entry.name, entry.href),
                ...(power ? [] : [entry.type === 'base' ? 'Base' : powerTypeLabel(entry.type!)]),
                formatNumber(entry.stats!.power),
                formatNumber(entry.stats!.luck),
                entry.stats!.powerBonus ?? '',
                entry.text ?? '',
                (entry.detailHref && entry.detail ? link(entry.detail, entry.detailHref) : (entry.detail ?? '')) +
                  (entry.limited && entry.detail !== 'Limited edition' ? ', limited edition' : ''),
              ]),
            )
        : '';
    })
    .filter(Boolean)
    .join('\n\n');
}

export function powerIndex() {
  return list(
    powerPages.map(
      (p) => link(p.name, p.href) + ': top match for ' + formatCount(powerTypeMouseCount(p.slug), 'mouse', 'mice'),
    ),
  );
}

export function powerPage(type: PowerType) {
  const mice = powerTypeMice(type);
  const groups = new Map(getAllMiceGroups().map((g) => [g.name, g]));
  const places = powerTypePlaces(type).slice(0, 6);
  return join(
    places.length &&
      '## Where to hunt\n\nLocations with the most mice that share this top power type. A tie counts for each matching type.\n\n' +
        list(
          places.map(
            (place) =>
              link(place.name, place.href) + ': ' + formatCount(place.count, 'matching mouse', 'matching mice'),
          ),
        ),
    mice.length &&
      '## Mice by effectiveness\n\n' +
        table(
          ['Mouse', 'Group', 'Effectiveness and minluck'],
          mice.map((m) => [
            link(m.name, m.href),
            link(m.group, groups.has(m.group) ? '/groups/' + groups.get(m.group)!.id : undefined),
            m.text,
          ]),
        ),
    '## Weapons by rank',
    trapTables(type, '###'),
  );
}

export function currencies() {
  return currencyEntries()
    .map((entry) =>
      join(
        '## ' + entry.name,
        [entry.href && link(entry.name, entry.href), entry.detail].filter(Boolean).join(': '),
        list((entry.links ?? []).map((trade) => link(trade.name, trade.href))),
      ),
    )
    .join('\n\n');
}

export function hunterHammer() {
  return list(
    getAllGameItems()
      .flatMap((item) => {
        const { parts, discards } = getItemSources(item.type);
        if (!parts.length && !discards) return [];
        return [
          {
            name: item.name,
            row:
              itemLink(item) +
              ' (' +
              classificationName(item.classification) +
              '): ' +
              (discards ? 'Smashing discards this item. You get no parts.' : partText(parts)),
          },
        ];
      })
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((entry) => entry.row),
  );
}

export function springEggHunt() {
  return join(
    list(
      getAllGameItems()
        .flatMap((item) => {
          const egg = springEggs.get(item.type);
          if (!egg) return [];
          const { mouse, instruction, areas } = egg;
          const where = areas.map((name) => link(name, shopLink(LOCATION_ALIASES[name] ?? name)));
          return [
            {
              name: item.name,
              row:
                itemLink(item) +
                ': ' +
                [
                  instruction,
                  mouse && 'Catch ' + link(mouse.name, '/mice/' + mouseSlug(mouse.type)) + '.',
                  where.length && 'Found in ' + listFormat.format(where) + '.',
                ]
                  .filter(Boolean)
                  .join(' '),
            },
          ];
        })
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((entry) => entry.row),
    ),
    'We list locations where hunters found the egg at least five times in one season. We name a mouse only when every catch in the [MHCT](https://mhct.win/) records points to it. Requirements can change each spring.',
  );
}

/** A group's mice, under a heading for each subgroup as on the group page. */
export function groupMice(
  group: Parameters<typeof getMiceForGroup>[0],
  mouseRow: (m: ReturnType<typeof getMiceForGroup>[number]) => string,
) {
  const mice = getMiceForGroup(group);
  const sections: { name: string; mice: typeof mice }[] = [];
  for (const mouse of mice) {
    const name = mouse.subgroup || group.name;
    const entry = sections.find((s) => s.name === name);
    if (entry) entry.mice.push(mouse);
    else sections.push({ name, mice: [mouse] });
  }
  return (
    '## ' +
    formatCount(mice.length, 'mouse', 'mice') +
    '\n\n' +
    (sections.length > 1
      ? sections.map((s) => '### ' + s.name + ' (' + s.mice.length + ')\n\n' + list(s.mice.map(mouseRow))).join('\n\n')
      : list(mice.map((m) => mouseRow(m) + (m.subgroup ? ' (' + m.subgroup + ')' : ''))))
  );
}
