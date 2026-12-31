'use client';

import clsx from 'clsx';
import React, { useMemo } from 'react';

import {
  CalculatorWorkspace,
  Metrics,
  TableRegion,
  firstThClasses,
  leftThClasses,
  rowHeaderClasses,
  tdClasses,
  thClasses,
} from '@/components/field-guide/calculator';
import styles from '@/components/field-guide/calculator.module.css';
import { StartOver } from '@/components/field-guide/start-over';
import { ItemPicker, type PickerOption } from '@/components/item-picker';
import { PageLink } from '@/components/page-link';
import { itemPath } from '@/lib/crafting';
import {
  GOLEM,
  GOLEM_DATA,
  GOLEM_LOCATIONS,
  MAX_GOLEM_LEVEL,
  SHIELD,
  SOURCES,
  affordableLevel,
  auraHours,
  batchHaul,
  forgeCost,
  golemHaul,
  golemItems,
  golemsFor,
  golemsFromParts,
  levelStats,
  locationsWithItem,
  partsShort,
  rewardTrack,
  shieldBreak,
  snowCost,
  upgradeCost,
  type GolemLocation,
  type GolemReward,
  type HaulPart,
  type Parts,
  type Slot,
} from '@/lib/golem-planner';
import { itemImageUrl } from '@/lib/image-urls';
import { sameEntries } from '@/lib/saved-entries';
import { useStoredPlan } from '@/lib/use-stored-state';
import { formatCount, formatNumber } from '@/utils';

import { NumberField } from '../catch-rate-estimator/fields';
import { EMPTY, EMPTY_SAVED, MAX_COUNT, fromSaved, parseEntries, toSaved, type Entries } from './entries';

const listFormat = new Intl.ListFormat('en', { type: 'conjunction' });
const leftTdClasses = 'px-3 py-3 text-left text-sm text-zinc-600 dark:text-zinc-400';
const mutedClasses = 'text-sm/6 text-zinc-600 dark:text-zinc-400';
const tableClasses = clsx(styles.rows, 'min-w-full divide-y divide-zinc-200 dark:divide-zinc-800');
const headClasses = 'bg-zinc-50 dark:bg-zinc-800/50';
const bodyClasses = 'divide-y divide-zinc-200 dark:divide-zinc-800';
const headingClasses = 'text-base font-semibold text-zinc-950 dark:text-white';

const SLOT_NAME: Record<Slot, string> = {
  level: 'Every golem',
  area: 'Area Loot',
  hat: 'Magical Holiday Hat',
  scarf: 'Magical Holiday Scarf',
};

const locationOptions: PickerOption[] = GOLEM_LOCATIONS.map((location) => ({
  value: location.id,
  name: location.name,
  group: location.region,
}));

const itemOptions: PickerOption[] = golemItems().map((item) => ({
  value: item.type,
  name: item.name,
  image: itemImageUrl(item.type),
}));
const itemNames = new Map(itemOptions.map((option) => [option.value, option.name]));

function ItemLink({ reward }: { reward: Pick<GolemReward, 'type' | 'name'> }) {
  return <PageLink href={itemPath(reward.type)}>{reward.name}</PageLink>;
}

/** "3 Snow Golem Heads and 7 Snow Golem Limbs". */
function partsList(parts: Parts): string {
  return listFormat.format(
    [
      [parts.heads, 'Snow Golem Head'],
      [parts.torsos, 'Snow Golem Torso'],
      [parts.limbs, 'Snow Golem Limb'],
    ]
      .filter(([count]) => (count as number) > 0)
      .map(([count, name]) => formatCount(count as number, name as string)),
  );
}

/** How a slot hands out an entry: always, or one of several with the preview's rarity label. */
function chance(part: HaulPart): string {
  if (part.choices === 1) return part.slot === 'level' ? 'Always' : 'Every slot';
  return `${part.rarity ?? 'No label'}, 1 of ${part.choices}`;
}

const perGolem = (part: HaulPart) =>
  part.choices === 1 ? formatNumber(part.quantity * part.slots) : `Up to ${formatNumber(part.quantity * part.slots)}`;

export function GolemPlanner() {
  const [saved, setSaved] = useStoredPlan('mouse.rip:golem-planner', EMPTY_SAVED, parseEntries);
  const entries = useMemo(() => fromSaved(saved), [saved]);
  const setEntries = (update: (current: Entries) => Entries) =>
    setSaved((current) => toSaved(update(fromSaved(current))));
  const set =
    <K extends keyof Entries>(key: K) =>
    (value: Entries[K]) =>
      setEntries((current) => ({ ...current, [key]: value }));

  const location = GOLEM_LOCATIONS.find((row) => row.id === entries.location);
  const level = entries.level ?? 1;
  const owned: Parts = { heads: entries.heads ?? 0, torsos: entries.torsos ?? 0, limbs: entries.limbs ?? 0 };
  const hasParts = entries.heads !== undefined || entries.torsos !== undefined || entries.limbs !== undefined;
  const buildable = golemsFromParts(owned);
  const golems = entries.golems ?? (hasParts ? buildable : 1);
  const hats = Math.min(entries.hats ?? 0, golems);
  const scarves = Math.min(entries.scarves ?? 0, golems);
  const short = partsShort(golems, owned);
  const missing = short.heads + short.torsos + short.limbs > 0;
  const stats = levelStats(level);
  const haul = location ? batchHaul(location, level, golems, hats, scarves) : [];
  const hailstone = golems * stats.hailstone;
  const shardsBack = golems * stats.shards;
  const threeCannons = shieldBreak(3);

  const title = location ? `${formatCount(golems, 'golem')} to ${location.name}` : 'Choose where to send your golems';

  return (
    <>
      <CalculatorWorkspace
        title={title}
        location={location?.slug ?? ''}
        figure={location ? formatCount(hailstone, 'Hailstone', 'Hailstone') : undefined}
        message="Choose where to send your golems."
        breakdown={location ? 'Rewards per golem' : undefined}
        summary={
          location ? (
            <>
              <Metrics
                items={[
                  ['Hailstone', formatNumber(hailstone)],
                  ['Reinforced Ice Shards', formatNumber(shardsBack)],
                  ['Winter Aura', formatCount(auraHours(golems, hats), 'hour')],
                ]}
              />
              <p>
                Level {formatNumber(level)} golems with {formatCount(level, 'Area Loot slot')} each
                {hats > 0 && <>, {formatNumber(hats)} in a hat</>}
                {scarves > 0 && <>, {formatNumber(scarves)} in a scarf</>}.
              </p>
              {hasParts && entries.golems === undefined && <p>Your parts build {formatCount(buildable, 'golem')}.</p>}
              {hasParts && missing && (
                <p>
                  You need {partsList(short)} more: {formatCount(forgeCost(short).hunts, 'hunt')} and{' '}
                  {formatNumber(forgeCost(short).cinnamon)} Compressed Cinnamon in the Golem Workshop forges, or{' '}
                  {formatNumber(snowCost(short))} Animated Snow at last year’s shop prices.
                </p>
              )}
              <p className={mutedClasses}>
                Each golem takes {formatCount(GOLEM.hunts, 'hunt')} to come back. One break of the Ice Fortress shield
                takes {formatNumber(threeCannons.hailstone)} Hailstone with three cannons firing.
              </p>
            </>
          ) : (
            <p>Choose where to send your golems.</p>
          )
        }
      >
        <form className="space-y-5" aria-label="Golem planner" onSubmit={(event) => event.preventDefault()}>
          <fieldset className={clsx(styles.panel, 'space-y-4')}>
            <legend className={styles.legend}>Golems</legend>
            <ItemPicker
              label="Send them to"
              options={locationOptions}
              value={entries.location}
              onChange={set('location')}
              placeholder="Choose a location"
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <NumberField
                label="Golem level"
                placeholder="1"
                value={entries.level}
                onChange={set('level')}
                min={1}
                max={MAX_GOLEM_LEVEL}
              />
              <NumberField
                label="Golems to send"
                placeholder={hasParts ? formatNumber(buildable) : '1'}
                value={entries.golems}
                onChange={set('golems')}
                min={0}
                max={MAX_COUNT}
              />
              <NumberField
                label="Magical Holiday Hats"
                placeholder="0"
                value={entries.hats}
                onChange={set('hats')}
                min={0}
                max={MAX_COUNT}
              />
              <NumberField
                label="Magical Holiday Scarves"
                placeholder="0"
                value={entries.scarves}
                onChange={set('scarves')}
                min={0}
                max={MAX_COUNT}
              />
            </div>
          </fieldset>
          <fieldset className={clsx(styles.panel, 'space-y-4')}>
            <legend className={styles.legend}>Parts you have</legend>
            <div className="grid grid-cols-3 gap-3">
              <NumberField
                label="Heads"
                placeholder="0"
                value={entries.heads}
                onChange={set('heads')}
                min={0}
                max={MAX_COUNT}
              />
              <NumberField
                label="Torsos"
                placeholder="0"
                value={entries.torsos}
                onChange={set('torsos')}
                min={0}
                max={MAX_COUNT}
              />
              <NumberField
                label="Limbs"
                placeholder="0"
                value={entries.limbs}
                onChange={set('limbs')}
                min={0}
                max={MAX_COUNT}
              />
            </div>
          </fieldset>
          <fieldset className={clsx(styles.panel, 'space-y-4')}>
            <legend className={styles.legend}>Goals</legend>
            <ItemPicker
              label="Item you want"
              options={itemOptions}
              value={entries.target}
              onChange={set('target')}
              placeholder="Type an item name"
              clearable
              clearLabel="No item"
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <NumberField
                label="How many"
                placeholder="0"
                value={entries.wanted}
                onChange={set('wanted')}
                min={0}
                max={MAX_COUNT}
              />
              <NumberField
                label="Golems claimed so far"
                placeholder="0"
                value={entries.claimed}
                onChange={set('claimed')}
                min={0}
                max={MAX_COUNT}
              />
              <NumberField
                label="Reinforced Ice Shards you have"
                placeholder="0"
                value={entries.shards}
                onChange={set('shards')}
                min={0}
                max={MAX_COUNT}
              />
            </div>
          </fieldset>
          <StartOver
            value={saved}
            empty={sameEntries(entries, EMPTY)}
            onClear={() => setSaved(EMPTY_SAVED)}
            onRestore={setSaved}
            plan={saved}
          />
        </form>
      </CalculatorWorkspace>

      {location && <HaulTable location={location} level={level} golems={golems} hats={hats} scarves={scarves} />}
      {location && haul.length > 0 && entries.target && (
        <TargetSection
          location={location}
          level={level}
          target={entries.target}
          wanted={entries.wanted ?? 0}
          planned={haul.find((line) => line.type === entries.target)}
        />
      )}
      {!location && entries.target && (
        <TargetSection location={undefined} level={level} target={entries.target} wanted={entries.wanted ?? 0} />
      )}
      <LevelTable level={level} shards={entries.shards} shardsBack={stats.shards} />
      <RewardTrack claimed={entries.claimed ?? 0} sending={location ? golems : 0} />
      <ShieldTable hailstone={location ? hailstone : undefined} />
    </>
  );
}

function HaulTable({
  location,
  level,
  golems,
  hats,
  scarves,
}: {
  location: GolemLocation;
  level: number;
  golems: number;
  hats: number;
  scarves: number;
}) {
  const lines = golemHaul(location, level, { hat: hats > 0, scarf: scarves > 0 });
  const carriers: Record<Slot, number> = { level: golems, area: golems, hat: hats, scarf: scarves };
  return (
    <section className="mt-6" aria-label={`Rewards per golem from ${location.name}`}>
      <TableRegion label={`Rewards per golem from ${location.name}`}>
        <table className={tableClasses}>
          <thead className={headClasses}>
            <tr>
              <th scope="col" className={firstThClasses}>
                Item
              </th>
              <th scope="col" className={leftThClasses}>
                From
              </th>
              <th scope="col" className={leftThClasses}>
                Chance
              </th>
              <th scope="col" className={thClasses}>
                Per golem
              </th>
              <th scope="col" className={thClasses}>
                {formatCount(golems, 'golem')}
              </th>
            </tr>
          </thead>
          <tbody className={bodyClasses}>
            {lines.flatMap((line) =>
              line.parts.map((part, index) => {
                const total = part.quantity * part.slots * carriers[part.slot];
                return (
                  <tr key={`${line.type}-${part.slot}-${index}`}>
                    <th scope="row" className={rowHeaderClasses}>
                      <ItemLink reward={line} />
                    </th>
                    <td data-label="From" className={leftTdClasses}>
                      {SLOT_NAME[part.slot]}
                      {part.slots > 1 && ` (${formatCount(part.slots, 'slot')})`}
                    </td>
                    <td data-label="Chance" className={leftTdClasses}>
                      {chance(part)}
                    </td>
                    <td data-label="Per golem" className={tdClasses}>
                      {perGolem(part)}
                    </td>
                    <td data-label={formatCount(golems, 'golem')} className={tdClasses}>
                      {part.choices === 1 ? formatNumber(total) : `Up to ${formatNumber(total)}`}
                    </td>
                  </tr>
                );
              }),
            )}
          </tbody>
        </table>
      </TableRegion>
      <p className={clsx(mutedClasses, 'mt-3')}>
        Each Area Loot slot, and each of a hat’s {GOLEM.hatSlots} slots, gives one of the entries listed for it. MHWiki
        doesn’t publish the odds, so a slot with several entries counts only toward the most a golem can bring back. The
        rarity labels are the game’s loot preview as recorded in 2024, and entries added since have none. A Lucky Golden
        Shield adds {GOLEM.shieldGildedCharms} Gilded Charms to each golem you claim.
      </p>
    </section>
  );
}

function TargetSection({
  location,
  level,
  target,
  wanted,
  planned,
}: {
  location: GolemLocation | undefined;
  level: number;
  target: string;
  wanted: number;
  planned?: { guaranteed: number; upTo: number };
}) {
  const name = itemNames.get(target) ?? target;
  const sources = locationsWithItem(target);
  // Per golem, with neither, a hat, a scarf, or both.
  const configs = location
    ? (
        [
          ['No hat or scarf', false, false],
          ['With a hat', true, false],
          ['With a scarf', false, true],
          ['With a hat and a scarf', true, true],
        ] as const
      ).map(([label, hat, scarf]) => {
        const line = golemHaul(location, level, { hat, scarf }).find((row) => row.type === target);
        return { label, guaranteed: line?.guaranteed ?? 0, upTo: line?.upTo ?? 0 };
      })
    : [];
  const anyFromHere = configs.some((config) => config.upTo > 0);
  return (
    <section className="mt-8" aria-labelledby="golem-target">
      <h2 id="golem-target" className={headingClasses}>
        <ItemLink reward={{ type: target, name }} />
      </h2>
      {location && !anyFromHere && (
        <p className={clsx(mutedClasses, 'mt-2')}>Golems sent to {location.name} don’t bring it back.</p>
      )}
      {location && anyFromHere && (
        <TableRegion label={`Golems for ${name}`} className="mt-4">
          <table className={tableClasses}>
            <thead className={headClasses}>
              <tr>
                <th scope="col" className={firstThClasses}>
                  Golem
                </th>
                <th scope="col" className={thClasses}>
                  Always
                </th>
                <th scope="col" className={thClasses}>
                  At most
                </th>
                {wanted > 0 && (
                  <th scope="col" className={thClasses}>
                    Golems for {formatNumber(wanted)}
                  </th>
                )}
              </tr>
            </thead>
            <tbody className={bodyClasses}>
              {configs.map((config) => {
                const sure = golemsFor(wanted, config.guaranteed);
                const best = golemsFor(wanted, config.upTo);
                return (
                  <tr key={config.label}>
                    <th scope="row" className={rowHeaderClasses}>
                      {config.label}
                    </th>
                    <td data-label="Always" className={tdClasses}>
                      {formatNumber(config.guaranteed)}
                    </td>
                    <td data-label="At most" className={tdClasses}>
                      {formatNumber(config.upTo)}
                    </td>
                    {wanted > 0 && (
                      <td data-label={`Golems for ${formatNumber(wanted)}`} className={tdClasses}>
                        {sure !== undefined
                          ? formatNumber(sure)
                          : best !== undefined
                            ? `At least ${formatNumber(best)}`
                            : 'None'}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableRegion>
      )}
      {location && anyFromHere && wanted > 0 && configs.every((config) => config.guaranteed === 0) && (
        <p className={clsx(mutedClasses, 'mt-3')}>
          No slot here always gives {name}, so the count is the fewest golems it could take if every slot that can roll
          it did. The real number depends on odds MHWiki doesn’t publish.
        </p>
      )}
      {planned && planned.guaranteed > 0 && (
        <p className={clsx(mutedClasses, 'mt-3')}>Your planned golems bring back {formatNumber(planned.guaranteed)}.</p>
      )}
      {sources.length > 0 && (
        <>
          <h3 className="mt-6 text-sm font-semibold text-zinc-950 dark:text-white">Locations that give {name}</h3>
          <TableRegion label={`Locations that give ${name}`} className="mt-3">
            <table className={tableClasses}>
              <thead className={headClasses}>
                <tr>
                  <th scope="col" className={firstThClasses}>
                    Location
                  </th>
                  <th scope="col" className={leftThClasses}>
                    From
                  </th>
                  <th scope="col" className={leftThClasses}>
                    Chance
                  </th>
                  <th scope="col" className={thClasses}>
                    Per golem
                  </th>
                </tr>
              </thead>
              <tbody className={bodyClasses}>
                {sources.flatMap((source) =>
                  source.slots.map((part) => (
                    <tr
                      key={`${source.location.id}-${part.slot}`}
                      className={clsx(source.location.id === location?.id && 'bg-(--blush)')}
                    >
                      <th scope="row" className={rowHeaderClasses}>
                        <PageLink href={`/locations/${source.location.slug}`}>{source.location.name}</PageLink>
                      </th>
                      <td data-label="From" className={leftTdClasses}>
                        {SLOT_NAME[part.slot]}
                      </td>
                      <td data-label="Chance" className={leftTdClasses}>
                        {chance(part)}
                      </td>
                      <td data-label="Per golem" className={tdClasses}>
                        {part.slot === 'area' ? `${formatNumber(part.quantity)} per slot` : perGolem(part)}
                      </td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </TableRegion>
        </>
      )}
    </section>
  );
}

function LevelTable({ level, shards, shardsBack }: { level: number; shards: number | undefined; shardsBack: number }) {
  const reach = shards === undefined ? undefined : affordableLevel(level, shards);
  const last = Math.min(MAX_GOLEM_LEVEL, Math.max(level + 8, 10));
  const rows = [];
  for (let n = level; n <= last; n++) rows.push(levelStats(n));
  return (
    <section className="mt-8" aria-labelledby="golem-levels">
      <h2 id="golem-levels" className={headingClasses}>
        Golem levels
      </h2>
      {reach && (
        <p className={clsx(mutedClasses, 'mt-2')}>
          {reach.level > level
            ? `Your shards raise your golems to level ${formatNumber(reach.level)} (${formatNumber(reach.spent)} shards).`
            : `Level ${formatNumber(level + 1)} takes ${formatNumber(levelStats(level + 1).cost)} shards.`}
        </p>
      )}
      <TableRegion label="Golem levels" className="mt-4">
        <table className={tableClasses}>
          <thead className={headClasses}>
            <tr>
              <th scope="col" className={firstThClasses}>
                Level
              </th>
              <th scope="col" className={thClasses}>
                Shards from level {formatNumber(level)}
              </th>
              <th scope="col" className={thClasses}>
                Golems at level {formatNumber(level)} to earn the rest
              </th>
              <th scope="col" className={thClasses}>
                Hailstone
              </th>
              <th scope="col" className={thClasses}>
                Shards back
              </th>
              <th scope="col" className={leftThClasses}>
                Bonus added
              </th>
            </tr>
          </thead>
          <tbody className={bodyClasses}>
            {rows.map((row) => {
              const cost = upgradeCost(level, row.level);
              const toEarn = Math.max(0, cost - (shards ?? 0));
              return (
                <tr key={row.level} className={clsx(reach && row.level <= reach.level && 'bg-(--blush)')}>
                  <th scope="row" className={rowHeaderClasses}>
                    {formatNumber(row.level)}
                  </th>
                  <td data-label={`Shards from level ${formatNumber(level)}`} className={tdClasses}>
                    {formatNumber(cost)}
                  </td>
                  <td data-label={`Golems at level ${formatNumber(level)}`} className={tdClasses}>
                    {formatNumber(golemsFor(toEarn, shardsBack) ?? 0)}
                  </td>
                  <td data-label="Hailstone" className={tdClasses}>
                    {formatNumber(row.hailstone)}
                  </td>
                  <td data-label="Shards back" className={tdClasses}>
                    {formatNumber(row.shards)}
                  </td>
                  <td data-label="Bonus added" className={leftTdClasses}>
                    {row.bonus.length
                      ? row.bonus.map((reward, index) => (
                          <React.Fragment key={reward.type}>
                            {index > 0 && ', '}
                            {formatNumber(reward.quantity)} <ItemLink reward={reward} />
                          </React.Fragment>
                        ))
                      : 'None'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableRegion>
      <p className={clsx(mutedClasses, 'mt-3')}>
        Each level also adds an Area Loot slot, and a golem keeps every bonus from the levels below its own. From{' '}
        <PageLink href={SOURCES.levels}>MHWiki’s golem level table</PageLink>; past level{' '}
        {formatNumber(GOLEM_DATA.levels.length)} a level costs 3 × level × level shards.
      </p>
    </section>
  );
}

const STATUS = { claimed: 'Claimed', reached: 'With these golems' } as const;

function RewardTrack({ claimed, sending }: { claimed: number; sending: number }) {
  const track = rewardTrack(claimed, sending);
  return (
    <section className="mt-8" aria-labelledby="golem-track">
      <h2 id="golem-track" className={headingClasses}>
        Reward track
      </h2>
      <TableRegion label="Reward track" className="mt-4">
        <table className={tableClasses}>
          <thead className={headClasses}>
            <tr>
              <th scope="col" className={firstThClasses}>
                Golems claimed
              </th>
              <th scope="col" className={leftThClasses}>
                Rewards
              </th>
              <th scope="col" className={thClasses}>
                Status
              </th>
            </tr>
          </thead>
          <tbody className={bodyClasses}>
            {track.map((row) => (
              <tr key={row.milestone} className={clsx(row.status === 'reached' && 'bg-(--blush)')}>
                <th scope="row" className={rowHeaderClasses}>
                  {formatNumber(row.golems)}
                </th>
                <td data-label="Rewards" className={leftTdClasses}>
                  {row.rewards.map((reward, index) => (
                    <React.Fragment key={reward.type}>
                      {index > 0 && ', '}
                      {formatNumber(reward.quantity)} <ItemLink reward={reward} />
                    </React.Fragment>
                  ))}
                </td>
                <td data-label="Status" className={tdClasses}>
                  {row.status === 'ahead' ? `${formatCount(row.golemsToGo, 'golem')} to go` : STATUS[row.status]}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableRegion>
      <p className={clsx(mutedClasses, 'mt-3')}>
        Every milestone also gives 5 Festive Spirit (10 at the last), and the 25-golem milestone adds 10 Cerulean Frost
        Globe Cannonballs. Claim each reward by hand. From <PageLink href={SOURCES.rewardTrack}>MHWiki</PageLink>.
      </p>
    </section>
  );
}

function ShieldTable({ hailstone }: { hailstone: number | undefined }) {
  const rows = [1, 2, 3].flatMap((cannons) =>
    [false, true].map((spirit) => ({ cannons, spirit, ...shieldBreak(cannons, spirit) })),
  );
  return (
    <section className="mt-8" aria-labelledby="golem-shield">
      <h2 id="golem-shield" className={headingClasses}>
        Ice Fortress shield
      </h2>
      <TableRegion label="Ice Fortress shield" className="mt-4">
        <table className={tableClasses}>
          <thead className={headClasses}>
            <tr>
              <th scope="col" className={firstThClasses}>
                Cannons firing
              </th>
              <th scope="col" className={thClasses}>
                Hunts per break
              </th>
              <th scope="col" className={thClasses}>
                Hailstone per break
              </th>
              {hailstone !== undefined && (
                <th scope="col" className={thClasses}>
                  Breaks from your golems
                </th>
              )}
            </tr>
          </thead>
          <tbody className={bodyClasses}>
            {rows.map((row) => (
              <tr key={`${row.cannons}-${row.spirit}`}>
                <th scope="row" className={rowHeaderClasses}>
                  {formatNumber(row.cannons)}
                  {row.spirit && ' with Festive Spirit'}
                </th>
                <td data-label="Hunts per break" className={tdClasses}>
                  {formatNumber(row.hunts)}
                </td>
                <td data-label="Hailstone per break" className={tdClasses}>
                  {formatNumber(row.hailstone)}
                </td>
                {hailstone !== undefined && (
                  <td data-label="Breaks from your golems" className={tdClasses}>
                    {formatNumber(Math.floor(hailstone / row.hailstone))}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </TableRegion>
      <p className={clsx(mutedClasses, 'mt-3')}>
        The shield has {formatNumber(SHIELD.hp)} HP. Each firing cannon deals 1 damage and uses 1 Hailstone a hunt, and
        Festive Spirit adds 1 damage. These are the <PageLink href={SOURCES.fortress}>2025 Ice Fortress rules</PageLink>
        ; MHWiki has no 2026 Ice Fortress page yet.
      </p>
    </section>
  );
}
