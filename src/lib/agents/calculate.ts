import {
  getAllMice,
  getCatchRateData,
  getMapPlannerData,
  getMouseBySlug,
  mouseSlug,
  prepareGameData,
} from '../game-data';
import { minlucksByValue, powerTypeSetLabel } from '../power-types';
import { buildCatalog, type Catalog } from '../catch-rate/data';
import { EXTRA_LIMITS, ZERO_DEFAULTS, applyChanges, setupFromParams, setupToParams } from '../hunt-setup/options';
import { sharedEstimate, percent } from '../hunt-setup/share';
import { catchAdvice, catchesPer100, estimateParams, missingTarget, readPin, sameHunt } from '../hunt-setup/objective';
import { encounterRequirement } from '../encounter';
import { findPopulation } from '../catch-rate/engine';
import { bestSetups } from '../catch-rate/best-setup';
import { findMouseByName, rankUp } from '../rank-up';
import { getTitles } from '../site-data';
import { WISDOM_BY_TITLE } from '../titles';
import { buildPlan, fewHunts, GUARANTEED_RATE, rankSetups } from '../map-plan';
import { LAST_START, reorderFloors } from '@/app/valour-rift-floors/calc';
import { craftEssences, ESSENCES } from '@/app/essence-calculator/calc';
import { calculateStrategies } from '@/app/queso-pump-calculator/calc';
import { vinesFor } from '@/app/moussu-picchu-calculator/calc';
import { battery } from '@/app/furoma-rift-calculator/calc';
import { drainHunts } from '@/app/bristle-woods-sand-calculator/calc';
import { MIN_LEVEL, resolveUpgrades, PARTS, type Part } from '@/app/fort-rox-calculator/calc';
import { DROPS, simulate, TILES, type Tile } from '@/app/floating-islands-calculator/calc';
import { GOLEM_GUARDIAN_TYPES, ISLE_IDOL_SKINS } from '../catch-rate/special';
import { isCompleteTrap, trapFromQuery } from '../hunter-trap';
import { wisdomSpotLines } from '../hunt-helpers-markdown';
import { wisdomPlaces } from '../wisdom-places';
import { valourRiftData } from '../valour-rift-mice';
import { simulate as simulateValourRift, type FireMode, type UltimateMode } from '@/app/valour-rift-simulator/calc';
import { EMPTY as VALOUR_RIFT_ENTRIES, FIRE_MODES, ULTIMATE_MODES, runFrom } from '@/app/valour-rift-simulator/entries';
import { WAVES, flatOdds, runWave, type WaveNumber } from '@/app/fiery-warpath-calculator/calc';
import { locationWithAvailability } from '../event-locations';
import { formatCount, formatNumber } from '@/utils';
import { origin } from './http';
import { calculators } from './tools';

let catalog: Catalog | undefined;
function objectiveRates({
  attraction,
  catchRate,
  catches,
}: {
  attraction: number;
  catchRate: number;
  catches: number;
}) {
  return `${catchesPer100(catches)} catches per 100 hunts, ${percent(attraction, 2)} attraction per hunt, ${percent(catchRate * 100)} catch if attracted`;
}
function huntRates({ attraction, catches, catchRate }: { attraction: number; catches: number; catchRate: number }) {
  return [
    percent(catchRate * 100) + ' estimated catch rate per encounter',
    percent(attraction) + ' attraction per hunt',
    catches.toFixed(1) + ' catches per 100 hunts',
  ].join(', ');
}

/** A mouse by game type, page slug, or name: "acolyte", "Acolyte", and "Acolyte Mouse" are the same mouse. */
function findMouse(value: string) {
  const wanted = value.trim().toLowerCase();
  const mice = getAllMice();
  return (
    getMouseBySlug(mouseSlug(wanted).replaceAll(' ', '-')) ??
    findMouseByName(mice, wanted) ??
    findMouseByName(mice, wanted + ' mouse')
  );
}

const FORT_ROX_COSTS = { howlite: 'Howlite', bloodstone: 'Bloodstone', gold: 'gold' } as const;

/** The trap parameters the rank-up calculator takes, in the catch rate estimator's names. */
const RANK_UP_TRAP = ['weapon', 'base', 'charm', 'type', 'power', 'luck'] as const;

/** Options the Valour Rift simulator takes beyond its example. */
const VALOUR_RIFT_OPTIONS = ['power', 'luck', 'step', 'hunts', 'retreat'] as const;

/** The most mice a map planner calculation takes. */
const MAP_MICE = 40;
/** Runs for a Valour Rift simulation: enough for steady percentages, quick enough for a request. */
const VALOUR_RIFT_RUNS = 2000;

export class InvalidInput extends Error {}

/** Lines written with the site's own paths, as calculation answers link: in full, since they aren't documents. */
function linkedInFull(lines: string[]) {
  return lines.map((line) => line.replaceAll('](/', '](' + origin + '/'));
}
function check(ok: unknown): asserts ok {
  if (!ok) throw new InvalidInput();
}
function amount(raw: string | null, min = 0, max = 1e9) {
  check(raw && /^\d+$/.test(raw) && Number(raw) >= min && Number(raw) <= max);
  return Number(raw);
}
export async function calculate(tool: string, q: URLSearchParams): Promise<string[]> {
  // Reject typos and conflicting values instead of calculating with silent defaults.
  const spec = calculators.get(tool);
  check(spec);
  const inputs = new Set(new URLSearchParams(spec[0]).keys());
  if (tool === 'rank-up-calculator') for (const key of ['target', 'bosses', ...RANK_UP_TRAP]) inputs.add(key);
  if (tool === 'valour-rift-simulator') for (const key of VALOUR_RIFT_OPTIONS) inputs.add(key);
  if (tool === 'catch-rate-estimator' || tool === 'best-setup') {
    // The UI parser normalizes old bookmarks and clamps out-of-range bonuses.
    // Reject lossy conversions here so the answer describes exactly what was requested.
    const parsed = setupFromParams(q);
    for (const [key, value] of setupToParams(parsed)) {
      check(q.get(key) === value);
      inputs.add(key);
    }
    for (const key of ZERO_DEFAULTS) if (q.get(key) === '0') inputs.add(key);
    // Totals already include every bonus, so a flag beside them would change nothing while the answer echoed it.
    if (parsed.manual)
      check(
        !q.has('bonus_luck') &&
          !q.has('bonus_power') &&
          !q.has('bonuses') &&
          q.get('gs') !== '0' &&
          q.get('codex') !== '1',
      );
    for (const [key, max] of Object.entries(EXTRA_LIMITS)) {
      if (q.has(key)) amount(q.get(key), 0, max);
    }
    if (q.has('golem_type')) check(Object.hasOwn(GOLEM_GUARDIAN_TYPES, q.get('golem_type')!));
    if (q.has('isle_idol')) check(Object.hasOwn(ISLE_IDOL_SKINS, q.get('isle_idol')!));
    inputs.add('target');
    if (tool === 'catch-rate-estimator') inputs.add('pin');
    inputs.add('stage');
    inputs.add('gs');
    check(!q.has('gs') || ['0', '1'].includes(q.get('gs')!));
  }
  for (const key of q.keys()) check(inputs.has(key) && q.getAll(key).length === 1);
  const n = (key: string, min = 0, max = 1e9) => amount(q.get(key), min, max);
  const values = (key: string, max = 10) => {
    const result = q.get(key)?.split(',');
    check(result && result.length <= max && result.every(Boolean));
    return result;
  };
  const rate = (key: string) => n(key, 0, 100) / 100;
  switch (tool) {
    case 'catch-rate-estimator':
    case 'best-setup': {
      await prepareGameData(['catch-rate.json']);
      catalog ??= buildCatalog(getCatchRateData());
      const data = catalog;
      const target = q.get('target');
      if (target !== null) check(data.mice.has(target));
      const name = target && data.mice.get(target)?.name;
      const requirement = target && encounterRequirement(target);
      const raw = setupFromParams(q);
      const setup = applyChanges(data, raw, {});
      check(
        raw.location &&
          raw.cheese &&
          setup.cheese === raw.cheese &&
          setup.empowered === raw.empowered &&
          (!q.has('stage') || setup.stage === raw.stage) &&
          (!raw.charm || data.charms.has(raw.charm)),
      );
      if (tool === 'catch-rate-estimator') {
        if (raw.manual) {
          check(!q.has('weapon') && !q.has('base') && !q.has('charm'));
        } else {
          check(!q.has('power') && !q.has('luck') && data.weapons.has(raw.weapon) && data.bases.has(raw.base));
        }
        const estimate = sharedEstimate(data, q);
        check(estimate);
        const { card, query, mouse } = estimate;
        const pin = readPin(q);
        if (q.has('pin')) check(pin && sameHunt(setup, pin));
        const pinned = pin && sharedEstimate(data, estimateParams(pin, target));
        if (pin) check(pinned);
        const before = target ? pinned?.mouse : pinned?.overall;
        const after = target ? mouse : estimate.overall;
        return [
          [card.location, card.stage, ...card.items.map((i) => i.name)].filter(Boolean).join(', '),
          ...(target ? [mouse ? name + ' — ' + objectiveRates(mouse) : missingTarget(data, target)] : []),
          ...(target && mouse?.catchRate === 0 ? [catchAdvice(data, target, setup)] : requirement ? [requirement] : []),
          ...(before && after
            ? ['Change from pinned setup: ' + (after.catches - before.catches).toFixed(2) + ' catches per 100 hunts.']
            : []),
          (target ? 'Overall: ' : '') + huntRates(estimate.overall),
          '[Open this setup](' + origin + '/catch-rate-estimator/s?' + query + ')',
        ];
      }
      const weapons = values('weapons'),
        bases = values('bases');
      check(
        !raw.manual &&
          !raw.weapon &&
          !raw.base &&
          weapons.every((w) => data.weapons.has(w)) &&
          bases.every((b) => data.bases.has(b)),
      );
      const results = bestSetups(
        setup,
        data,
        { weapons, bases, charms: [] },
        target ? { kind: 'mouse', mouse: target } : { kind: 'catchRate' },
        10,
      );
      if (!results.length) {
        const population = findPopulation(setup, data);
        if (!population) return ['No attraction data for this setup.'];
        if (!target) return ['No tested setup can catch these mice. Try a different weapon or charm.'];
        if (!population.mice.some((row) => row.type === target)) return [missingTarget(data, target)];
        return [`No tested setup can catch ${name}. ${catchAdvice(data, target, setup)}`];
      }
      return results
        .map(
          (r) =>
            (r.target ? name + ' — ' + objectiveRates(r.target) : huntRates(r)) +
            ' with [' +
            data.weapons.get(r.weapon)?.name +
            ' + ' +
            data.bases.get(r.base)?.name +
            '](' +
            origin +
            '/catch-rate-estimator/s?' +
            estimateParams({ ...setup, weapon: r.weapon, base: r.base }, target) +
            ')',
        )
        .concat(requirement ? [requirement] : []);
    }
    case 'minlucks': {
      await prepareGameData(['mice.json']);
      const m = findMouse(q.get('mouse') ?? '');
      check(m);
      const rows = minlucksByValue(m.minlucks);
      return [
        m.name,
        ...(encounterRequirement(m.type) ? [encounterRequirement(m.type)!] : []),
        ...(rows.length
          ? rows.map((r) => powerTypeSetLabel(r.types) + ': ' + formatNumber(r.value) + ' luck')
          : ['No recorded thresholds.']),
      ];
    }
    case 'map-planner': {
      await prepareGameData(['mice.json', 'map-planner.json']);
      // A real map holds 20 to 40 mice.
      const wanted = new Set(values('mice', MAP_MICE).map((name) => findMouse(name)?.id));
      check(!wanted.has(undefined));
      const mice = getAllMice().filter((m) => wanted.has(m.id));
      const plan = buildPlan(mice, getMapPlannerData());
      const ranked = rankSetups(plan.setups, 'best');
      const recordedRate = ({ rate, hunts }: { rate: number; hunts: number | null }) => {
        const evidence = !hunts
          ? 'sample size unknown'
          : fewHunts(hunts)
            ? `only ${hunts} recorded attraction${hunts === 1 ? '' : 's'}`
            : '';
        if (rate >= GUARANTEED_RATE && evidence) return evidence;
        return Number(rate.toFixed(3)) + '% per hunt at zero attraction bonus' + (evidence ? ` (${evidence})` : '');
      };
      // Reserve one place per clue before filling remaining slots with alternatives.
      const covered = new Set<number>();
      const selected = new Set<(typeof ranked)[number]>();
      for (const setup of ranked) {
        if (setup.mice.every(({ mouse }) => covered.has(mouse.id))) continue;
        selected.add(setup);
        for (const { mouse } of setup.mice) covered.add(mouse.id);
      }
      for (const setup of ranked) {
        if (selected.size >= 10) break;
        selected.add(setup);
      }
      return [
        ...ranked
          .filter((s) => selected.has(s))
          .map(
            (s) =>
              [locationWithAvailability(s.location), s.stage, s.cheese, s.charm].filter(Boolean).join(', ') +
              ': ' +
              s.mice.map((m) => m.mouse.name + ' ' + recordedRate(m)).join(', '),
          ),
        ...[...plan.guaranteed, ...plan.hard].map(
          (r) =>
            r.mouse.name +
            ': ' +
            [locationWithAvailability(r.location), r.stage, r.cheese, r.charm, recordedRate(r)]
              .filter(Boolean)
              .join(', '),
        ),
        ...plan.noData.map((m) => m.name + ': no matching setup in the planner data'),
      ];
    }
    case 'rank-up-calculator': {
      const titles = getTitles()
        .filter((t) => WISDOM_BY_TITLE[t.id] !== undefined)
        .map((t) => ({ ...t, wisdom: WISDOM_BY_TITLE[t.id], image: t.icon }));
      const wisdom = n('wisdom', 0, Number.MAX_SAFE_INTEGER);
      const perHunt = q.get('perhunt');
      if (perHunt !== null) check(/^\d+(?:\.\d+)?$/.test(perHunt) && Number(perHunt) > 0 && Number(perHunt) <= 1e9);
      const targetIndex = titles.findIndex((t) => t.id === q.get('target'));
      check(!q.has('target') || (targetIndex >= 0 && titles[targetIndex].wisdom > wisdom));
      const result = rankUp(titles, { currentIndex: 0, targetIndex, progress: '', exactWisdom: String(wisdom) });
      const hunts = perHunt ? Math.ceil(result.needed / Number(perHunt)) : 0;
      check(Number.isSafeInteger(hunts));
      check(!q.has('bosses') || (q.get('bosses') === '1' && RANK_UP_TRAP.some((key) => q.has(key))));
      const spots: string[] = [];
      if (RANK_UP_TRAP.some((key) => q.has(key))) {
        await prepareGameData(['catch-rate.json']);
        catalog ??= buildCatalog(getCatchRateData());
        const trap = trapFromQuery(q.toString());
        check(isCompleteTrap(trap));
        if (trap.manual) check(!q.has('weapon') && !q.has('base') && !q.has('charm'));
        else
          check(
            !q.has('type') &&
              !q.has('power') &&
              !q.has('luck') &&
              catalog.weapons.has(trap.weapon) &&
              catalog.bases.has(trap.base) &&
              (!q.has('charm') || catalog.charms.has(q.get('charm')!)),
          );
        spots.push(
          ...linkedInFull(
            wisdomSpotLines(catalog, trap, wisdomPlaces(), {
              titles: titles.map((t) => t.id),
              title: result.current.id,
              needed: result.needed,
              targetName: result.target?.name,
              bosses: q.has('bosses'),
            }),
          ),
        );
      }
      return [
        ...(result.target
          ? [
              result.current.name +
                ' → ' +
                result.target.name +
                ': ' +
                formatNumber(result.needed) +
                ' wisdom remaining',
              ...(perHunt ? [formatCount(hunts, 'hunt')] : []),
            ]
          : ['Highest known rank reached.']),
        ...spots,
      ];
    }
    case 'valour-rift-floors': {
      const start = n('floor', 1, LAST_START);
      return [
        'Next Eclipse at floor ' + formatNumber(start + 8 - (start % 8)),
        ...reorderFloors(start).map((r, i) => 'Floor ' + formatNumber(start + i) + ': ' + r.name),
      ];
    }
    case 'essence-calculator': {
      const counts = values('amounts').map((s) => amount(s));
      check(counts.length === ESSENCES.length);
      const { prisms, finalCounts } = craftEssences(counts);
      return [
        formatCount(prisms, 'Essence Prism') + ' required',
        ...finalCounts.map((v, i) => ESSENCES[i] + ': ' + formatNumber(v)),
      ];
    }
    case 'queso-pump-calculator':
      return calculateStrategies({
        nachore: n('nachore', 1),
        pumpLevel: n('level', 1, 10),
        useMagicEssence: false,
        useOesb: false,
        useQpc: false,
      }).map((r) => r.name + ': ' + formatCount(r.hunts, 'hunt') + ', ' + formatNumber(r.blandQueso) + ' Bland Queso');
    case 'moussu-picchu-calculator':
      return [false, true].map((magic) => {
        const count = vinesFor(n('dragonvine'), magic);
        return (
          formatNumber(count) +
          ' Arcanevines and ' +
          formatNumber(count) +
          ' Shadowvines ' +
          (magic ? 'with' : 'without') +
          ' Magic Essence'
        );
      });
    case 'furoma-rift-calculator': {
      const b = battery(n('level', 1, 10));
      return [
        formatNumber(b.cumulative) + ' Enerchi from empty',
        'Repair: ' +
          formatNumber(b.repair.fragments) +
          ' fragments, ' +
          formatNumber(b.repair.tinyPlatinumBars) +
          ' Tiny Platinum Bars, ' +
          formatNumber(b.repair.riftCircuitry) +
          ' Rift Circuitry',
      ];
    }
    case 'bristle-woods-sand-calculator':
      return [drainHunts(n('sand'), n('catch', 1, 100) / 100).toFixed(2) + ' expected hunts to drain sand'];
    case 'fort-rox-calculator': {
      const order = values('order', 12) as Part[];
      check(order.every((p) => PARTS.includes(p)));
      const { upgrades, beyondMax } = resolveUpgrades(MIN_LEVEL, order);
      check(!beyondMax.length);
      return [
        ...upgrades.map((r) => r.name),
        ...Object.entries(FORT_ROX_COSTS).map(
          ([key, name]) =>
            formatNumber(upgrades.reduce((a, r) => a + r[key as keyof typeof FORT_ROX_COSTS], 0)) + ' ' + name,
        ),
      ];
    }
    case 'floating-islands-calculator': {
      const tiles = values('tiles') as [Tile, Tile, Tile, Tile];
      check(tiles.length === 4 && tiles.every((t) => TILES.includes(t)) && rate('resource') <= rate('catch'));
      const sim = simulate({
        tiles,
        highAltitude: false,
        catchRate: rate('catch'),
        wardenCatchRate: rate('boss'),
        resourceCatchRate: rate('resource'),
        windBeforeTreasure: false,
        windAfterTreasure: false,
      });
      return [
        'Hunts to treasure: ' +
          (sim.milestones.treasure == null ? 'not reached' : formatNumber(sim.milestones.treasure)),
        ...DROPS.map(({ key, name }) => name + ': ' + sim.noRetreat.total[key].toFixed(2)),
      ];
    }
    case 'fiery-warpath-calculator': {
      const wave = n('wave', 1, 3) as WaveNumber;
      check(WAVES.includes(wave));
      const catchRate = n('catch', 1, 100) / 100;
      const result = runWave({ wave, oddsFor: () => flatOdds(wave, catchRate) });
      check(!result.stalled);
      return [
        'Simplified estimate using one catch rate and equal attraction across groups. Bring extra cheese for misses.',
        formatCount(Math.round(result.hunts), 'hunt') + ' to clear wave ' + wave,
        formatNumber(Math.round(result.cheese)) + ' pieces of cheese',
        formatNumber(Math.round(result.streakRetreats)) + ' mice removed by streak retreats',
      ];
    }
    case 'valour-rift-simulator': {
      const flag = (key: string) => {
        check(!q.has(key) || ['0', '1'].includes(q.get(key)!));
        return q.get(key) === '1';
      };
      const fire = (q.get('fire') ?? 'off') as FireMode;
      const ultimate = (q.get('ultimate') ?? 'none') as UltimateMode;
      check(Object.hasOwn(FIRE_MODES, fire) && Object.hasOwn(ULTIMATE_MODES, ultimate));
      const text = (key: string) => {
        if (!q.has(key)) return '';
        amount(q.get(key));
        return q.get(key)!;
      };
      const { options } = runFrom({
        ...VALOUR_RIFT_ENTRIES,
        speed: n('speed', 1, 10),
        sync: n('sync', 1, 7),
        siphon: n('siphon', 1, 5),
        umbra: flag('umbra'),
        superSiphon: flag('ssi'),
        stringStepping: flag('sste'),
        fire,
        ultimate,
        power: text('power'),
        luck: text('luck'),
        step: text('step'),
        hunts: text('hunts'),
        retreat: text('retreat'),
      });
      check(options);
      await prepareGameData(['catch-rate.json']);
      const run = simulateValourRift(options, valourRiftData(getCatchRateData()), VALOUR_RIFT_RUNS);
      const pct = (value: number) => (value * 100).toFixed(1) + '%';
      return [
        'Average floor ' + run.floor.toFixed(1) + ' over ' + formatNumber(run.runs) + ' runs',
        formatNumber(Math.round(run.hunts)) + ' hunts on average',
        run.loot.toFixed(0) + (options.umbra ? ' Cores of the Eclipse' : ' Fragments of the Eclipse'),
        ...run.eclipses.map(
          (row) => 'Ends past Eclipse ' + row.value + ': ' + pct(row.exactly) + ' (at least: ' + pct(row.atLeast) + ')',
        ),
      ];
    }
    default:
      throw new InvalidInput();
  }
}
