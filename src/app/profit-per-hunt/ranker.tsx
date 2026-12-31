'use client';

import clsx from 'clsx';
import { useSearchParams } from 'next/navigation';
import React, { useDeferredValue, useMemo, useState } from 'react';

import { Announce } from '@/components/announce';
import { ChoiceGroup } from '@/components/field-guide/choice-group';
import { JumpToResults } from '@/components/field-guide/jump-to-results';
import { LoadFailed } from '@/components/load-failed';
import { GameImage } from '@/components/game-image';
import { ItemPicker } from '@/components/item-picker';
import { HEADLINE_PANEL } from '@/components/panel';
import { Link } from '@/components/site-link';
import { NativeSelect } from '@/components/ui/native-select';
import regions from '@/data/locations.json';
import { Bonuses } from '@/app/catch-rate-estimator/bonuses';
import {
  CatalogStatus,
  Toggle,
  cardClasses,
  hintClasses,
  labelClasses,
  useCatchRateCatalog,
  useItemOptions,
} from '@/app/catch-rate-estimator/fields';
import { ManualTrap } from '@/app/catch-rate-estimator/manual';
import styles from '@/app/catch-rate-estimator/setup.module.css';
import type { Catalog } from '@/lib/catch-rate/data';
import { EMPTY_SETUP, cheeseType, hasTrap, setupToParams } from '@/lib/catch-rate/options';
import { cheapestCosts, inSuperBrie, type Cost, type EconomyData } from '@/lib/economy-cheese-cost';
import { loadEconomyData, loadProfitLoot } from '@/lib/economy-client';
import { loadMarketSnapshot, type MarketSnapshot } from '@/lib/economy-market';
import {
  REGIONS,
  locationRegion,
  profitSpots,
  rankSpots,
  type ProfitLootFile,
  type ProfitResult,
} from '@/lib/economy-profit';
import { isOpenNow, LOCATION_ALIASES } from '@/lib/event-locations';
import { itemImageUrl } from '@/lib/image-urls';
import { formatPriceDate } from '@/lib/market-history';
import { replaceQuery } from '@/lib/replace-query';
import { useClientIndex } from '@/lib/use-client-index';
import { formatGold, formatNumber, formatSb } from '@/utils';

import { EMPTY_PROFIT_QUERY, SAMPLE_CHOICES, readProfitQuery, writeProfitQuery, type ProfitQuery } from './query';

const PAGE = 25;
const PAGE_IDS = new Map(regions.flatMap((region) => region.locations.map((place) => [place.name, place.id])));

/**
 * A cheese with nothing to pay in gold, only items to hunt for. Counted as free, it would put every spot that uses it
 * at the top of the list.
 */
function onlyFarmed(cost: Cost | undefined): boolean {
  return !cost || cost.source.kind === 'farmed' || (cost.gold === 0 && cost.farmed > 0);
}

/** "−1,234" for a loss, as a plain minus sign rather than a hyphen. */
function signedGold(value: number): string {
  const rounded = Math.round(value);
  return rounded < 0 ? '−' + formatGold(-rounded) : formatGold(rounded);
}

export function ProfitPerHuntFromUrl() {
  const params = useSearchParams();
  return <ProfitPerHunt initial={readProfitQuery(new URLSearchParams(params.toString()))} syncUrl />;
}

export function ProfitPerHunt({
  initial = EMPTY_PROFIT_QUERY,
  syncUrl = false,
}: {
  initial?: ProfitQuery;
  /** Off for the prerendered fallback, which mustn't rewrite a link it couldn't read. */
  syncUrl?: boolean;
}) {
  const catalog = useCatchRateCatalog();
  const economy = useClientIndex(loadEconomyData);
  const loot = useClientIndex(loadProfitLoot);
  if (!catalog.data || !economy.data || !loot.data) {
    if (economy.failed || loot.failed) {
      return (
        <LoadFailed
          className={cardClasses}
          retry={() => {
            economy.retry();
            loot.retry();
          }}
        >
          The cost and loot data didn’t load.
        </LoadFailed>
      );
    }
    return <CatalogStatus failed={catalog.failed} retry={catalog.retry} />;
  }
  return <Ranker catalog={catalog.data} economy={economy.data} loot={loot.data} initial={initial} syncUrl={syncUrl} />;
}

/** The ranking itself, once the catch rate, cost and loot data are in. */
export function Ranker({
  catalog,
  economy,
  loot,
  initial,
  syncUrl,
  snapshot,
}: {
  catalog: Catalog;
  economy: EconomyData;
  loot: ProfitLootFile;
  initial: ProfitQuery;
  syncUrl: boolean;
  /** Prices already in hand, in place of loading Markethunt's. */
  snapshot?: MarketSnapshot;
}) {
  const [query, setQuery] = useState(initial);
  const update = (changes: Partial<ProfitQuery>) => {
    const next = { ...query, ...changes };
    setQuery(next);
    if (syncUrl) replaceQuery(writeProfitQuery(next));
  };
  const { trap } = query;
  const setTrap = (next: typeof trap) => update({ trap: next });
  const options = useItemOptions(catalog, trap);
  const loaded = useClientIndex(loadMarketSnapshot, !snapshot);
  const market = snapshot ? { data: snapshot, failed: false, retry: () => {} } : loaded;
  const prices = market.data?.prices ?? null;
  const costs = useMemo(() => cheapestCosts(economy, { prices, title: query.title }), [economy, prices, query.title]);
  const spots = useMemo(() => profitSpots(catalog, { charms: query.charms }), [catalog, query.charms]);

  // Ranking every spot takes a moment; let typing in the trap fields stay quick while it catches up.
  const trapKey = useDeferredValue(setupToParams(trap).toString());
  const ranked = useMemo(() => {
    if (!hasTrap(trap)) return [];
    return rankSpots(catalog, trap, spots, {
      loot: loot.loot,
      prices,
      cheeseGold: (type) => costs.get(type)?.gold ?? 0,
    });
    // The trap is in trapKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalog, trapKey, spots, loot, prices, costs]);

  const shown = ranked.filter((result) => {
    const name = catalog.locationName.get(result.spot.location) ?? '';
    if (query.location && result.spot.location !== query.location) return false;
    if (query.region && locationRegion(name) !== query.region) return false;
    if (!query.closed && !isOpenNow(name)) return false;
    if (!query.bosses && result.singleMouse) return false;
    if (!query.farmed && onlyFarmed(costs.get(cheeseType(result.setup)))) return false;
    // MH-Tools rates publish no sample size, so the minimum only applies to MHCT's.
    return result.source !== 'mhct' || result.sample >= query.minSample;
  });
  const [limit, setLimit] = useState(PAGE);
  const best = shown[0];

  const locationOptions = useMemo(
    () =>
      catalog.locations
        .filter((place) => !query.region || locationRegion(place.name) === query.region)
        .map((place) => ({ value: place.id, name: place.name, group: locationRegion(place.name) }))
        .sort((a, b) => REGIONS.indexOf(a.group) - REGIONS.indexOf(b.group) || a.name.localeCompare(b.name)),
    [catalog, query.region],
  );
  const powerType = catalog.weapons.get(trap.weapon)?.powerType;

  return (
    <div className={styles.layout}>
      <form
        id="setup"
        tabIndex={-1}
        className="min-w-0 scroll-mt-4 space-y-4"
        aria-label="Your trap and filters"
        onSubmit={(event) => event.preventDefault()}
      >
        <fieldset className={clsx(cardClasses, 'space-y-4')}>
          <legend className="sr-only">Your trap</legend>
          <ChoiceGroup
            label="Trap input"
            options={[
              { value: 'gear', label: 'Choose gear' },
              { value: 'manual', label: 'Enter stats' },
            ]}
            value={trap.manual ? 'manual' : 'gear'}
            onChange={(mode) => {
              if ((mode === 'manual') === Boolean(trap.manual)) return;
              setTrap(mode === 'manual' ? { ...EMPTY_SETUP, manual: { powerType: '' } } : EMPTY_SETUP);
            }}
          />
          {trap.manual ? (
            <ManualTrap totals={trap.manual} onChange={(manual) => setTrap({ ...trap, manual })} />
          ) : (
            <>
              <ItemPicker
                label="Weapon"
                options={options.weapons}
                value={trap.weapon}
                onChange={(weapon) => setTrap({ ...trap, weapon })}
              />
              <ItemPicker
                label="Base"
                options={options.bases}
                value={trap.base}
                onChange={(base) => setTrap({ ...trap, base })}
              />
              <ItemPicker
                label="Charm"
                options={options.charms}
                value={trap.charm}
                onChange={(charm) => setTrap({ ...trap, charm })}
                placeholder="No charm"
                clearable
                clearLabel="No charm"
              />
            </>
          )}
        </fieldset>
        {!trap.manual && (
          <div className={cardClasses}>
            <Bonuses setup={trap} onChange={setTrap} powerTypes={powerType ? [powerType] : undefined} />
          </div>
        )}
        <fieldset className={clsx(cardClasses, 'space-y-4')}>
          <legend className="sr-only">Which spots</legend>
          <label className={labelClasses}>
            Region
            <NativeSelect
              value={query.region}
              onChange={(event) => {
                const region = event.target.value;
                const keep = !region || locationRegion(catalog.locationName.get(query.location) ?? '') === region;
                update({ region, location: keep ? query.location : '' });
              }}
            >
              <option value="">Every region</option>
              {REGIONS.map((region) => (
                <option key={region} value={region}>
                  {region}
                </option>
              ))}
            </NativeSelect>
          </label>
          <ItemPicker
            label="Location"
            options={locationOptions}
            value={query.location}
            onChange={(location) => update({ location })}
            placeholder="Every location"
            clearable
            clearLabel="Every location"
          />
          <div className="grid grid-cols-2 gap-3">
            <label className={labelClasses}>
              Your title
              <NativeSelect value={query.title} onChange={(event) => update({ title: event.target.value })}>
                <option value="">Any title</option>
                {economy.titles.map((title) => (
                  <option key={title.id} value={title.id}>
                    {title.name}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <label className={labelClasses}>
              Fewest hunts
              <NativeSelect
                value={query.minSample}
                onChange={(event) => update({ minSample: Number(event.target.value) })}
              >
                {SAMPLE_CHOICES.map((value) => (
                  <option key={value} value={value}>
                    {value ? formatNumber(value) : 'Any'}
                  </option>
                ))}
              </NativeSelect>
            </label>
          </div>
          <p className={hintClasses}>Your title sets how many pieces a potion makes, for cheese you brew.</p>
          <Toggle checked={query.charms} onChange={(charms) => update({ charms })}>
            Include spots that need a particular charm
          </Toggle>
          <Toggle checked={query.closed} onChange={(closed) => update({ closed })}>
            Include event areas that are closed now
          </Toggle>
          <Toggle checked={query.bosses} onChange={(bosses) => update({ bosses })}>
            Include stages with only one mouse, such as bosses
          </Toggle>
          <Toggle checked={query.farmed} onChange={(farmed) => update({ farmed })}>
            Include cheese with no gold price
          </Toggle>
        </fieldset>
        {best && <JumpToResults target="results" label={signedGold(best.profit) + ' gold a hunt'} />}
      </form>

      <section id="results" tabIndex={-1} aria-labelledby="results-heading" className="min-w-0 scroll-mt-4 space-y-4">
        <h2 id="results-heading" className="sr-only">
          Gold per hunt
        </h2>
        <Announce>
          {best
            ? `Best: ${signedGold(best.profit)} gold a hunt at ${catalog.locationName.get(best.spot.location)}.`
            : ''}
        </Announce>
        <PriceStatus date={market.data?.date} failed={market.failed} retry={market.retry} />
        {!hasTrap(trap) ? (
          <p className="rounded-2xl border border-dashed border-(--field-edge) p-6 text-center text-sm">
            {trap.manual
              ? 'Enter your power type, power, and luck to rank where to hunt.'
              : 'Pick a weapon and base to rank where to hunt.'}
          </p>
        ) : !market.data && !market.failed ? (
          // Without prices, loot counts as nothing and SUPER|brie+ as free: a list that reorders once they arrive.
          <div
            role="status"
            aria-label="Loading"
            className="h-96 animate-pulse rounded-(--radius-panel) bg-muted motion-reduce:animate-none"
          />
        ) : shown.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-(--field-edge) p-6 text-center text-sm">
            No spots match. Try another region or allow fewer hunts.
          </p>
        ) : (
          <>
            <Results
              catalog={catalog}
              economy={economy}
              loot={loot}
              results={shown.slice(0, limit)}
              prices={prices}
              costs={costs}
            />
            {shown.length > limit && (
              <button
                type="button"
                className="text-sm font-semibold text-(--plum) underline underline-offset-4"
                onClick={() => setLimit(limit + PAGE)}
              >
                Show {Math.min(PAGE, shown.length - limit)} more of {formatNumber(shown.length)}
              </button>
            )}
          </>
        )}
        <p className={hintClasses}>
          Gold per hunt adds the gold from the mice you catch and the Markethunt value of the loot they drop, then takes
          off the cheese a hunt uses: one piece for each mouse attracted, caught or not. Loot is each mouse’s average
          from MHCT, counting only items in the location’s own loot table; loot that can’t be traded counts as nothing.
          Cheese costs come from the{' '}
          <Link className="source-link" href="/cheese-cost-calculator">
            cheese cost calculator
          </Link>
          . Charms used up, stale cheese, and location bonuses such as the Fort Rox Ballista aren’t counted.
        </p>
      </section>
    </div>
  );
}

function PriceStatus({ date, failed, retry }: { date?: string; failed: boolean; retry: () => void }) {
  if (date) return <p className={hintClasses}>Marketplace prices from Markethunt, {formatPriceDate(date)}.</p>;
  if (!failed) return <p className={hintClasses}>Loading Markethunt prices. Until then, loot counts as nothing.</p>;
  return (
    <p role="alert" className={hintClasses}>
      Couldn’t load Markethunt prices, so loot counts as nothing and cheese costs use shop gold only.{' '}
      <button type="button" className="font-medium text-(--plum) underline underline-offset-2" onClick={retry}>
        Try again
      </button>
    </p>
  );
}

function Results({
  catalog,
  economy,
  loot,
  results,
  prices,
  costs,
}: {
  catalog: Catalog;
  economy: EconomyData;
  loot: ProfitLootFile;
  results: ProfitResult[];
  prices: ReadonlyMap<number, number> | null;
  costs: ReturnType<typeof cheapestCosts>;
}) {
  const showSb = inSuperBrie(1, economy, prices) !== undefined;
  return (
    <div className={`overflow-x-auto ${HEADLINE_PANEL}`}>
      <table className="w-full text-sm">
        <caption className="sr-only">Gold per hunt for each spot, most first</caption>
        <thead className="text-left text-xs text-zinc-600 dark:text-zinc-400">
          <tr className="border-b border-zinc-200 dark:border-zinc-800">
            <th scope="col" className="px-3 py-2.5 font-medium sm:pl-4">
              Where
            </th>
            <th scope="col" className="hidden px-3 py-2.5 text-right font-medium sm:table-cell">
              Mouse gold
            </th>
            <th scope="col" className="hidden px-3 py-2.5 text-right font-medium sm:table-cell">
              Loot
            </th>
            <th scope="col" className="hidden px-3 py-2.5 text-right font-medium sm:table-cell">
              Cheese
            </th>
            <th scope="col" className="px-3 py-2.5 text-right font-medium sm:pr-4">
              Per hunt
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {results.map((result) => (
            <Row
              key={JSON.stringify(result.spot)}
              result={result}
              catalog={catalog}
              economy={economy}
              loot={loot}
              prices={prices}
              costs={costs}
              showSb={showSb}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Row({
  result,
  catalog,
  economy,
  loot,
  prices,
  costs,
  showSb,
}: {
  result: ProfitResult;
  catalog: Catalog;
  economy: EconomyData;
  loot: ProfitLootFile;
  prices: ReadonlyMap<number, number> | null;
  costs: ReturnType<typeof cheapestCosts>;
  showSb: boolean;
}) {
  const { spot, setup } = result;
  const name = catalog.locationName.get(spot.location) ?? spot.location;
  const page = PAGE_IDS.get(LOCATION_ALIASES[name] ?? name);
  const cheese = cheeseType(setup);
  const cheeseName = catalog.cheeseName.get(cheese) ?? cheese;
  const cost = costs.get(cheese);
  const charm = spot.charm !== '-' ? catalog.charms.get(spot.charm)?.name : undefined;
  const top = result.topLoot[0] && loot.items[result.topLoot[0].id];
  const sb = inSuperBrie(result.profit, economy, prices);
  const sample =
    result.source === 'mh-tools'
      ? 'MH-Tools rates, no sample size'
      : `${formatNumber(result.sample)} hunts${result.sample < 1000 ? ', small sample' : ''}`;
  return (
    <tr>
      <td className="px-3 py-2 align-top sm:pl-4">
        <span className="flex items-start gap-2">
          <GameImage src={itemImageUrl(cheese)} width={28} height={28} className="mt-0.5 size-7 shrink-0" />
          <span className="min-w-0">
            {page ? (
              <Link href={`/locations/${page}`} className="font-medium row-link">
                {name}
              </Link>
            ) : (
              <span className="font-medium">{name}</span>
            )}
            {spot.stage !== '-' && <span className="text-(--muted)"> ({spot.stage})</span>}
            <span className="block text-xs text-zinc-600 dark:text-zinc-400">
              {cheeseName}
              {charm ? ` with ${charm}` : ''}
            </span>
            <span className="block text-xs text-zinc-600 dark:text-zinc-400">{sample}</span>
            <span className="block text-xs text-zinc-600 tabular-nums sm:hidden dark:text-zinc-400">
              {signedGold(result.gold)} mouse gold, {signedGold(result.loot)} loot, {signedGold(result.cheeseCost)}{' '}
              cheese
            </span>
            <Link
              href={'/catch-rate-estimator?' + setupToParams(setup)}
              className="text-xs font-medium text-(--plum) underline underline-offset-2"
            >
              Catch rates ({formatNumber(Math.round(result.catches * 100))} catches in 100 hunts)
            </Link>
          </span>
        </span>
      </td>
      <td className="hidden px-3 py-2 text-right align-top tabular-nums sm:table-cell">{signedGold(result.gold)}</td>
      <td className="hidden px-3 py-2 text-right align-top tabular-nums sm:table-cell">
        {signedGold(result.loot)}
        {top && <span className="block max-w-40 truncate text-xs text-(--muted)">mostly {top.name}</span>}
      </td>
      <td className="hidden px-3 py-2 text-right align-top tabular-nums sm:table-cell">
        {result.cheeseCost > 0 ? '−' + formatGold(result.cheeseCost) : '0'}
        {cost && cost.source.kind === 'farmed' ? (
          <span className="block text-xs text-(--muted)">no gold price</span>
        ) : (
          cost && cost.farmed > 0 && <span className="block text-xs text-(--muted)">plus farmed parts</span>
        )}
      </td>
      <td className="px-3 py-2 text-right align-top tabular-nums sm:pr-4">
        <span className="font-semibold text-zinc-950 dark:text-white">{signedGold(result.profit)}</span>
        <span className="block text-xs text-(--muted)">gold</span>
        {showSb && sb !== undefined && (
          <span className="block text-xs text-(--muted)">
            {sb < 0 ? '−' + formatSb(-sb) : formatSb(sb)} SUPER|brie+
          </span>
        )}
      </td>
    </tr>
  );
}
