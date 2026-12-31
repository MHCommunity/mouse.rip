import { formatNumber } from '@/utils';

import { join, list, table } from './agents/markdown';
import {
  FORGE,
  GOLEM,
  GOLEM_DATA,
  GOLEM_LOCATIONS,
  SHIELD,
  SOURCES,
  levelBonus,
  shieldBreak,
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
  const shield = table(
    ['Cannons firing', 'Festive Spirit', 'Hunts per break', 'Hailstone per break'],
    [1, 2, 3].flatMap((cannons) =>
      [false, true].map((spirit) => {
        const result = shieldBreak(cannons, spirit);
        return [cannons, spirit ? 'Yes' : 'No', result.hunts, result.hailstone];
      }),
    ),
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
    'What a Snow Golem brings back from each location at each level in the Great Winter Hunt 2026, what it costs, and the reward track. Open the page to plan a batch of golems and count the golems a reward takes.',
    '## How golems work',
    list([
      `A golem takes ${GOLEM.heads} Snow Golem Head, ${GOLEM.torsos} Snow Golem Torso, and ${GOLEM.limbs} Snow Golem Limbs. Send it to any location outside the event you can travel to. It comes back after ${GOLEM.hunts} hunts; each Festive Jingle Bell takes one hunt off.`,
      'A golem gives Hailstone, Reinforced Ice Shards, and the bonus items for its level, plus one slot of the location’s Area Loot per level.',
      `A Magical Holiday Hat adds ${GOLEM.hatSlots} slots from the hat list and a scarf adds ${GOLEM.scarfSlots} from the scarf list. A Lucky Golden Shield adds ${GOLEM.shieldGildedCharms} Gilded Charms.`,
      'Each slot gives one entry from its list. A list with one entry gives it every time. MHWiki publishes no odds for lists with several entries; the rarity labels are the in-game loot preview as recorded in 2024, and entries added since have none.',
      `Claiming a golem gives ${GOLEM.auraHours} hours of Winter Aura, or ${GOLEM.hatAuraHours} if it wore a hat.`,
      `A golem keeps every level bonus below its level, so a level 10 golem gives ${rewardText(levelBonus(10))}.`,
      `Golem Workshop forges (2025 rules): a head or torso takes ${FORGE.head} units of progress and a limb ${FORGE.limb}. Each running forge uses ${FORGE.cinnamonPerHunt} Compressed Cinnamon and makes 1 unit a hunt, or ${FORGE.festiveSpiritProgress} with Festive Spirit.`,
      `Ice Fortress shield (2025 rules): ${SHIELD.hp} HP. Each firing cannon deals 1 damage and uses 1 Hailstone a hunt; Festive Spirit adds 1 damage. Catching the Frost King resets it.`,
    ]),
    '## Golem levels',
    levels,
    'Past level ' +
      GOLEM_DATA.levels.length +
      ' a level costs 3 × level × level shards, brings back 5 Hailstone, and gives shards equal to its level.',
    '## Reward track',
    track,
    'Every milestone also gives 5 Festive Spirit (10 at the last), and the 25-golem milestone adds 10 Cerulean Frost Globe Cannonballs.',
    '## Ice Fortress shield',
    shield,
    '## Rewards by location',
    rewards,
    '## Sources',
    list([
      '[MHWiki: Great Winter Hunt 2026](' + SOURCES.event + ')',
      '[mhwiki-tools golem loot preview](' + SOURCES.rarity + ')',
      '[MHWiki: Golem Workshop 2025](' + SOURCES.workshop + ')',
      '[MHWiki: Ice Fortress 2025](' + SOURCES.fortress + ')',
    ]),
  );
}
