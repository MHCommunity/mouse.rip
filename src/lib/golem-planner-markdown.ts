import { formatNumber } from '@/utils';

import { join, list, table } from './agents/markdown';
import {
  GOLEM,
  GOLEM_DATA,
  GOLEM_LOCATIONS,
  SOURCES,
  levelBonus,
  upgradeCost,
  type GolemReward,
} from './golem-planner';

const rewardText = (rewards: GolemReward[], withRarity = false) =>
  rewards
    .map(
      (reward) =>
        formatNumber(reward.quantity) +
        ' ' +
        reward.name +
        (withRarity && reward.rarity ? ' (' + reward.rarity + ')' : ''),
    )
    .join(', ');

/** The Golem planner's Markdown body: the golem rules and every table the page works from. */
export function golemPlannerMarkdown(): string {
  const levels = table(
    ['Level', 'Shards from the level before', 'Shards from level 1', 'Hailstone', 'Shards back', 'Bonus added'],
    GOLEM_DATA.levels.map((row) => [
      row.level,
      formatNumber(row.cost),
      formatNumber(upgradeCost(1, row.level)),
      row.hailstone,
      row.shards,
      rewardText(row.bonus),
    ]),
  );
  const track = table(
    ['Golems claimed', 'Rewards'],
    GOLEM_DATA.rewardTrack.map((row) => [row.golems, rewardText(row.rewards)]),
  );
  const rewards = table(
    [
      'Location',
      'Region',
      'Area Loot (one entry per slot)',
      'Magical Holiday Hat (3 slots)',
      'Magical Holiday Scarf (1 slot)',
    ],
    GOLEM_LOCATIONS.map((location) => [
      '[' + location.name + '](/locations/' + location.slug + ')',
      location.region,
      rewardText(location.area, true),
      rewardText(location.hat, true),
      rewardText(location.scarf, true),
    ]),
  );
  return join(
    'What a Snow Golem brings back from each location at each level in the Great Winter Hunt 2026, what it costs, and the reward track. Open the page to plan a batch of golems and count golems for guaranteed rewards.',
    '## How golems work',
    list([
      `A golem takes ${GOLEM.heads} Snow Golem Head, ${GOLEM.torsos} Snow Golem Torso, and ${GOLEM.limbs} Snow Golem Limbs. Send it to any location outside the event you can travel to. It comes back after ${GOLEM.hunts} hunts; each Festive Jingle Bell takes one hunt off.`,
      'A golem gives Hailstone, Reinforced Ice Shards, and the bonus items for its level, plus one slot of the location’s Area Loot per level.',
      `A Magical Holiday Hat adds ${GOLEM.hatSlots} slots from the hat list and a scarf adds ${GOLEM.scarfSlots} from the scarf list. A Lucky Golden Shield adds ${GOLEM.shieldGildedCharms} Gilded Charms.`,
      'Each slot gives one entry from its list. A list with one entry gives it every time. MHWiki publishes no odds for lists with several entries. Rarity labels are the game’s 2024 loot preview; newer entries have none.',
      `Claiming a golem gives ${GOLEM.auraHours} hours of Winter Aura, or ${GOLEM.hatAuraHours} if it wore a hat.`,
      `A golem keeps every level bonus below its level, so a level 10 golem gives ${rewardText(levelBonus(10))}.`,
    ]),
    '## Golem levels',
    levels,
    'Past level ' +
      GOLEM_DATA.levels.length +
      ' a level costs 3 × level × level shards, brings back 5 Hailstone, and gives shards equal to its level.',
    '## Reward track',
    track,
    'Every milestone also gives 5 Festive Spirit (10 at the last), and the 25-golem milestone adds 10 Cerulean Frost Globe Cannonballs.',
    '## Rewards by location',
    rewards,
    '## Sources',
    list([
      '[MHWiki: Great Winter Hunt 2026](' + SOURCES.event + ')',
      '[mhwiki-tools golem loot preview](' + SOURCES.rarity + ')',
    ]),
  );
}
