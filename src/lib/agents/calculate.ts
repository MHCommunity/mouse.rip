import { getAllMice, getCatchRateData, getMouseBySlug, mouseSlug, prepareGameData } from '../game-data';
import { minlucksByValue, powerTypeSetLabel } from '../power-types';
import { buildCatalog, type Catalog } from '../catch-rate/data';
import { applyChanges, setupFromParams, setupToParams } from '../catch-rate/options';
import { sharedEstimate, percent } from '../catch-rate/share';
import { bestSetups } from '../catch-rate/best-setup';
import { rankUp } from '../rank-up';
import { getTitles } from '../site-data';
import { WISDOM_BY_TITLE } from '../titles';
import { buildPlan, rankSetups, type PlannerData } from '../map-plan';
import { reorderFloors } from '@/app/valour-rift-floors/calc';
import { calculateFinalEssences, computeCraftables, ESSENCES } from '@/app/essence-calculator/calc';
import { calculateStrategies } from '@/app/queso-pump-calculator/calc';
import { vinesFor } from '@/app/moussu-picchu-calculator/calc';
import { battery } from '@/app/furoma-rift-calculator/calc';
import { drainHunts } from '@/app/bristle-woods-sand-calculator/calc';
import { MIN_LEVEL, resolveUpgrades, PARTS, type Part } from '@/app/fort-rox-calculator/calc';
import { simulate, TILES, type Tile } from '@/app/floating-islands-calculator/calc';
import { readAsset } from './assets';
import { origin } from './http';
import { calculators } from './tools';

let catalog: Catalog | undefined;
let planner: PlannerData | undefined;
export class InvalidInput extends Error {}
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
  if (tool === 'rank-up-calculator') inputs.add('target');
  if (tool === 'catch-rate-estimator' || tool === 'best-setup') {
    for (const key of setupToParams(setupFromParams(q)).keys()) inputs.add(key);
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
      const raw = setupFromParams(q);
      const setup = applyChanges(data, raw, {});
      check(
        raw.location &&
          raw.cheese &&
          setup.cheese === raw.cheese &&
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
        const { card, query } = estimate;
        return [
          [card.location, card.stage, ...card.items.map((i) => i.name)].filter(Boolean).join(' · '),
          card.rate + ' estimated catch rate',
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
      const results = bestSetups(setup, data, { weapons, bases, charms: [] }, { kind: 'catchRate' }, 10);
      check(results.length);
      return results.map(
        (r) =>
          percent(r.catchRate * 100) +
          ' · [' +
          data.weapons.get(r.weapon)?.name +
          ' + ' +
          data.bases.get(r.base)?.name +
          '](' +
          origin +
          '/catch-rate-estimator/s?' +
          setupToParams({ ...setup, weapon: r.weapon, base: r.base }) +
          ')',
      );
    }
    case 'minlucks': {
      await prepareGameData(['mice.json']);
      const m = getMouseBySlug(mouseSlug(q.get('mouse') ?? ''));
      check(m);
      const rows = minlucksByValue(m.minlucks);
      return [
        m.name,
        ...(rows.length
          ? rows.map((r) => powerTypeSetLabel(r.types) + ' · ' + r.value + ' luck')
          : ['No recorded thresholds.']),
      ];
    }
    case 'map-planner': {
      await prepareGameData(['mice.json']);
      const types = new Set(values('mice').map(mouseSlug));
      const mice = getAllMice().filter((m) => types.has(mouseSlug(m.type)));
      check(mice.length === types.size);
      planner ??= JSON.parse(await readAsset('/planner.json')) as PlannerData;
      const plan = buildPlan(mice, planner);
      return [
        ...rankSetups(plan.setups, 'best')
          .slice(0, 10)
          .map((s) =>
            [s.location, s.stage, s.cheese, s.charm, s.mice.map((m) => m.mouse.name + ' ' + m.rate + '%').join(', ')]
              .filter(Boolean)
              .join(' · '),
          ),
        ...[...plan.guaranteed, ...plan.hard].map((r) =>
          [r.mouse.name, r.location, r.stage, r.cheese, r.charm, r.rate + '%'].filter(Boolean).join(' · '),
        ),
        ...plan.noData.map((m) => m.name + ' · no samples'),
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
      return result.target
        ? [
            result.current.name + ' → ' + result.target.name + ' · ' + result.needed + ' wisdom remaining',
            ...(perHunt ? [hunts + ' hunts'] : []),
          ]
        : ['Highest known rank reached.'];
    }
    case 'valour-rift-floors': {
      const start = n('floor', 1, 9999999);
      return [
        'Next Eclipse at floor ' + (start + 8 - (start % 8)),
        ...reorderFloors(start).map((r, i) => start + i + ' · ' + r.name),
      ];
    }
    case 'essence-calculator': {
      const counts = values('amounts').map((s) => amount(s));
      check(counts.length === ESSENCES.length);
      return [
        computeCraftables(counts).reduce((a, b) => a + b, 0) + ' Essence Prisms required',
        ...calculateFinalEssences(counts).map((v, i) => ESSENCES[i] + ' · ' + v),
      ];
    }
    case 'queso-pump-calculator':
      return calculateStrategies({
        nachore: n('nachore', 1),
        pumpLevel: n('level', 1, 10),
        useMagicEssence: false,
        useOesb: false,
        useQpc: false,
      }).map((r) => r.name + ' · ' + r.hunts + ' hunts · ' + r.blandQueso + ' Bland Queso');
    case 'moussu-picchu-calculator':
      return [
        vinesFor(n('dragonvine'), false) + ' vines without Magic Essence',
        vinesFor(n('dragonvine'), true) + ' vines with Magic Essence',
      ];
    case 'furoma-rift-calculator': {
      const b = battery(n('level', 1, 10));
      return [
        b.cumulative + ' Enerchi from empty',
        'Repair · ' +
          b.repair.fragments +
          ' fragments, ' +
          b.repair.tinyPlatinumBars +
          ' Tiny Platinum Bars, ' +
          b.repair.riftCircuitry +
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
        ...(['howlite', 'bloodstone', 'gold'] as const).map(
          (key) => upgrades.reduce((a, r) => a + r[key], 0) + ' ' + key,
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
        'Hunts to treasure · ' + (sim.milestones.treasure ?? 'not reached'),
        ...Object.entries(sim.noRetreat.total).map(([k, v]) => k + ' · ' + Number(v).toFixed(2)),
      ];
    }
    default:
      throw new InvalidInput();
  }
}
