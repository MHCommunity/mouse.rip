/**
 * What the estimator's pickers offer for a location, and the setup as a URL.
 *
 * The URL is the way in for other tools: MouseHunt Improved (or a bookmarklet) can open
 * /catch-rate-estimator?location=…&weapon=… with the hunter's camp filled in. Every value is the game's own
 * type ("floating_law_upgraded_weapon"), so a link never depends on how a name is spelled.
 */

import { compareCheeseNames } from '../cheese-order';
import { baseForStage, pickerStage } from '../catch-rate/stages';
import { BONUSES } from '../catch-rate/bonuses';
import { EMPOWERABLE_CHEESES, GOLEM_GUARDIAN_TYPES, ISLE_IDOL_SKINS } from '../catch-rate/special';
import { POWER_TYPE_ORDER, type Catalog } from '../catch-rate/data';
import type { Extras, Setup, Trap, TrapTotals } from '../catch-rate/engine';
import { BONUS_LIMITS, EXTRA_LIMITS, STAT_LIMITS } from './limits';

export { pickerStage, resolveStage } from '../catch-rate/stages';
export { BONUS_LIMITS, EXTRA_LIMITS, STAT_LIMITS };

export const ESTIMATOR_STORAGE_KEY = 'mouse.rip:catch-rate-estimator';
export const MANUAL_TYPES = [...POWER_TYPE_ORDER, 'parental'];
/**
 * Where "Copy setup link" points: the estimator again, rendered per request so the link gets its own title and
 * social card. The estimator's own address is prerendered and can't do that.
 */
export const ESTIMATOR_SHARE_PATH = '/catch-rate-estimator/s';

/** For an extra with no limit of its own in EXTRA_LIMITS: a link with more would only break the maths. */
const EXTRA_MAX = 10_000;
const within = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * A trap's totals as the "Enter stats" fields hold them. Those fields and a link take whole numbers only, and a
 * part-charged Golem Guardian has an attraction bonus such as 22.5.
 */
export function manualTotals(trap: Trap): TrapTotals {
  return {
    powerType: trap.powerType,
    power: within(Math.round(trap.power), 0, STAT_LIMITS.power),
    luck: within(Math.round(trap.luck), 0, STAT_LIMITS.luck),
    attraction: within(Math.round(trap.attraction), 0, STAT_LIMITS.attraction),
  };
}

/** A location's stages as the picker shows them, in the data's order. '-' means the location has none. */
export function stagesFor(catalog: Catalog, location: string): string[] {
  const stages = new Set<string>();
  for (const population of catalog.populations) {
    if (population.location === location) stages.add(pickerStage(population.stage));
  }
  return [...stages];
}

function sampledCheeses(catalog: Catalog, location: string, stage: string) {
  const types = new Set<string>();
  for (const population of catalog.populations) {
    if (population.location === location && pickerStage(population.stage) === stage) {
      types.add(population.cheese);
    }
  }
  return [...types].map((type) => ({ type, name: catalog.cheeseName.get(type) ?? type }));
}

/** Cheeses with attraction data at a location and stage. */
export function cheesesFor(catalog: Catalog, location: string, stage: string) {
  return sampledCheeses(catalog, location, stage).sort(compareCheeseNames);
}

/** Older links use empowered=1. Prefer a distinct hunt sample when the game has one. */
export function cheeseChoices(catalog: Catalog, location: string, stage: string) {
  const cheeses = sampledCheeses(catalog, location, stage);
  const choices = cheeses.flatMap(({ type, name }) => {
    const plain = { value: type, name, cheese: type, empowered: false };
    const other = 'toxic_' + type;
    if (!EMPOWERABLE_CHEESES.has(type) || cheeses.some((c) => c.type === other)) return [plain];
    return [
      plain,
      { value: other, name: catalog.cheeseName.get(other) ?? 'Empowered ' + name, cheese: type, empowered: true },
    ];
  });
  return choices.sort(compareCheeseNames);
}

export function cheeseType(setup: Setup) {
  return setup.empowered && EMPOWERABLE_CHEESES.has(setup.cheese) ? 'toxic_' + setup.cheese : setup.cheese;
}

export function hasTrap(setup: Setup) {
  const manual = setup.manual;
  return manual
    ? Boolean(manual.powerType && manual.power !== undefined && manual.luck !== undefined)
    : Boolean(setup.weapon && setup.base);
}

/** Charms with their own attraction data for this location, stage and cheese. */
export function specialCharmsFor(catalog: Catalog, location: string, stage: string, cheese: string): Set<string> {
  return new Set(
    catalog.populations
      .filter(
        (population) =>
          population.location === location &&
          pickerStage(population.stage) === stage &&
          population.cheese === cheese &&
          population.charm !== '-',
      )
      .map((population) => population.charm),
  );
}

/** A setup with some fields changed, keeping the stage and cheese valid for the location. */
export function applyChanges(catalog: Catalog, setup: Setup, changes: Partial<Setup>): Setup {
  const next = { ...setup, ...changes };
  if (changes.cheese !== undefined && changes.empowered === undefined) next.empowered = false;
  const stages = stagesFor(catalog, next.location);
  // A new location starts at its first stage; a link that names no stage, or one the location lacks, does too.
  if ((changes.location !== undefined && changes.location !== setup.location) || !stages.includes(next.stage)) {
    next.stage = stages[0] ?? '-';
  }
  const available = cheeseChoices(catalog, next.location, next.stage);
  // Keep the equipped variant as a hunter moves between stages with separate and combined samples.
  const variant = available.find((option) => option.value === cheeseType(next));
  next.cheese = variant?.cheese ?? mostHuntedCheese(catalog, next.location, next.stage) ?? available[0]?.cheese ?? '';
  next.empowered = variant?.empowered ?? false;
  return next;
}

/**
 * The cheese with the most hunts recorded at a location and stage, as the one to start on.
 *
 * Alphabetical order would open the Mountain on Abominable Asiago and the Toxic Spill on a cheese hardly anyone
 * arms. A cheese hunted without any particular charm comes first, since one that only has data with a charm shows
 * nothing until the charm is picked too.
 */
function mostHuntedCheese(catalog: Catalog, location: string, stage: string): string | undefined {
  let best: Catalog['populations'][number] | undefined;
  for (const population of catalog.populations) {
    if (population.location !== location || pickerStage(population.stage) !== stage) continue;
    const plain = Number(population.charm === '-');
    const bestPlain = Number(best?.charm === '-');
    if (!best || plain > bestPlain || (plain === bestPlain && population.sample > best.sample)) best = population;
  }
  return best?.cheese;
}

/** URL parameter for each extra, with how to read it back. */
const EXTRA_PARAMS: { key: keyof Extras; param: string; kind: 'number' | 'integer' | 'flag' | 'text' }[] = [
  { key: 'battery', param: 'battery', kind: 'integer' },
  { key: 'ballista', param: 'ballista', kind: 'integer' },
  { key: 'cannon', param: 'cannon', kind: 'integer' },
  { key: 'amplifier', param: 'amp', kind: 'number' },
  { key: 'salt', param: 'salt', kind: 'integer' },
  { key: 'umbraFloor', param: 'umbra', kind: 'integer' },
  { key: 'golemType', param: 'golem_type', kind: 'text' },
  { key: 'golemCharge', param: 'golem_charge', kind: 'number' },
  { key: 'isleIdolSkin', param: 'isle_idol', kind: 'text' },
  { key: 'dentureToothless', param: 'toothless', kind: 'flag' },
  { key: 'acolyteCatches', param: 'acolytes', kind: 'integer' },
  { key: 'zokorWidth', param: 'zokor_width', kind: 'number' },
  { key: 'zokorBossDefeated', param: 'zokor_boss', kind: 'flag' },
  { key: 'warpathGuards', param: 'guards', kind: 'flag' },
  { key: 'acolyteSand', param: 'sand', kind: 'flag' },
  { key: 'meteorWidth', param: 'meteor', kind: 'number' },
  { key: 'dragonsMight', param: 'dragons_might', kind: 'flag' },
];

/** What a text extra may say. Anything else in a link is left out, the way an unknown item is. */
const EXTRA_CHOICES: Record<string, object> = { golem_type: GOLEM_GUARDIAN_TYPES, isle_idol: ISLE_IDOL_SKINS };

/** Parameters where 0 is the default, so a link leaves them out. */
export const ZERO_DEFAULTS = [
  'bonus_luck',
  'bonus_power',
  'codex',
  'empowered',
  ...EXTRA_PARAMS.filter(({ kind }) => kind === 'flag').map(({ param }) => param),
];

export const EMPTY_SETUP: Setup = {
  location: '',
  stage: '-',
  cheese: '',
  charm: '',
  weapon: '',
  base: '',
  empowered: false,
  goldenShield: true,
  riftstalker: false,
  bonusPower: 0,
  bonusLuck: 0,
  extras: {},
};

const finite = (value: string | null): number | undefined => {
  if (value === null || value.trim() === '') return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
};

/** A setup from URL parameters; anything missing or unreadable falls back to the empty setup. */
export function setupFromParams(params: URLSearchParams): Setup {
  const extras: Extras = {};
  for (const { key, param, kind } of EXTRA_PARAMS) {
    const value = params.get(param);
    if (value === null) continue;
    if (kind === 'flag') (extras as Record<string, unknown>)[key] = value === '1';
    else if (kind === 'number' || kind === 'integer') {
      const number = finite(value);
      const max = Object.hasOwn(EXTRA_LIMITS, param) ? EXTRA_LIMITS[param as keyof typeof EXTRA_LIMITS] : EXTRA_MAX;
      if (number !== undefined && (kind !== 'integer' || Number.isInteger(number)))
        (extras as Record<string, unknown>)[key] = within(number, 0, max);
    } else if (Object.hasOwn(EXTRA_CHOICES[param] ?? {}, value)) (extras as Record<string, unknown>)[key] = value;
  }
  const bonuses = [
    ...new Set(
      params
        .get('bonuses')
        ?.split(',')
        .filter((id) => BONUSES.has(id)),
    ),
  ];
  const total = (key: string, max: number) => {
    const n = finite(params.get(key));
    return n !== undefined && Number.isInteger(n) && n >= 0 && n <= max ? n : undefined;
  };
  const manual = params.has('type')
    ? {
        powerType: MANUAL_TYPES.find((type) => type === params.get('type')) ?? '',
        power: total('power', STAT_LIMITS.power),
        luck: total('luck', STAT_LIMITS.luck),
        attraction: total('attraction', STAT_LIMITS.attraction),
      }
    : undefined;
  return {
    ...(manual && { manual }),
    ...(bonuses.length && { bonuses }),
    location: params.get('location') ?? '',
    stage: params.get('stage') ?? '-',
    cheese: params.get('cheese') ?? '',
    charm: manual ? '' : (params.get('charm') ?? ''),
    weapon: manual ? '' : (params.get('weapon') ?? ''),
    base: manual ? '' : (params.get('base') ?? ''),
    empowered: params.get('empowered') === '1',
    goldenShield: params.get('gs') !== '0',
    riftstalker: params.get('codex') === '1',
    bonusPower: within(finite(params.get('bonus_power')) ?? 0, BONUS_LIMITS.power.min, BONUS_LIMITS.power.max),
    bonusLuck: within(finite(params.get('bonus_luck')) ?? 0, BONUS_LIMITS.luck.min, BONUS_LIMITS.luck.max),
    extras,
  };
}

/** What a saved setup says about its location, which a link to another location replaces. */
const PLACE_PARAMS = ['stage', 'cheese', 'empowered', 'target'];

/**
 * A link that names a place but no trap, such as a location page's, keeps the hunter's own setup: the saved one
 * with the link laid over it. The saved stage, cheese and target go when the link is for somewhere else.
 */
export function overlayOnSaved(saved: string, link: URLSearchParams): URLSearchParams {
  const merged = new URLSearchParams(saved);
  // Mouse pages specify a complete hunt. No stage means the default hunt even if a named
  // stage (e.g. Boss in the Ice Fortress) was saved at that same location.
  if (link.has('location') && (link.get('location') !== merged.get('location') || link.has('target'))) {
    for (const param of PLACE_PARAMS) merged.delete(param);
  }
  // A named cheese is plain unless the link explicitly empowers it.
  if (link.has('cheese')) merged.delete('empowered');
  if (link.has('weapon') || link.has('base') || link.has('charm')) {
    for (const key of ['type', 'power', 'luck', 'attraction']) merged.delete(key);
  }
  for (const [param, value] of link) merged.set(param, value);
  return merged;
}

type HuntSpot = { location: string; stage?: string | null; cheese: string; charm?: string | null };

/** Translate the attraction table's display names only when this exact sample includes the mouse. */
function huntParamsFor(catalog: Catalog, mouse: string, spot: HuntSpot) {
  const location = catalog.locations.find((entry) => entry.name === spot.location)?.id;
  const cheese = [...catalog.cheeseName].find(([, name]) => name === spot.cheese)?.[0];
  // A spot only names a charm when the mouse never comes without it, so the link has to arm it.
  const charm = spot.charm ? [...catalog.charms.values()].find((item) => item.name === spot.charm)?.type : '';
  if (!location || !cheese || charm === undefined) return undefined;

  const stage = spot.stage || '-';
  const attractsIt = catalog.populations.some(
    (population) =>
      population.location === location &&
      population.stage === stage &&
      population.cheese === cheese &&
      population.charm === (charm || '-') &&
      population.mice.some((entry) => entry.type === mouse),
  );
  if (!attractsIt) return undefined;

  const params = new URLSearchParams({ location });
  if (stage !== '-') params.set('stage', pickerStage(stage));
  params.set('cheese', cheese);
  if (charm) params.set('charm', charm);
  params.set('target', mouse);
  return params;
}

/** Best Setup compares bases, so it cannot promise a sample tied to one specific base. */
export function bestSetupLinkFor(catalog: Catalog, mouse: string, spot: HuntSpot) {
  if (spot.stage && pickerStage(spot.stage) !== spot.stage) return;
  const params = huntParamsFor(catalog, mouse, spot);
  if (!params) return;
  params.set('keep', '1');
  return `/best-setup?${params.toString()}`;
}

export function estimatorLinkFor(catalog: Catalog, mouse: string, spot: HuntSpot) {
  const params = huntParamsFor(catalog, mouse, spot);
  if (!params) return;
  let label = 'Your catch rate there';
  if (spot.stage && pickerStage(spot.stage) !== spot.stage) {
    const base = baseForStage(catalog, params.get('location')!, spot.stage);
    if (!base) return;
    params.set('base', base);
    params.set('keep', '1');
    label = 'Catch rate with ' + catalog.bases.get(base)!.name;
  }
  return { href: '/catch-rate-estimator?' + params, label };
}

/** URL parameters for a setup, leaving out what's empty or at its default so links stay short. */
export function setupToParams(setup: Setup): URLSearchParams {
  const params = new URLSearchParams();
  const set = (param: string, value: string | undefined) => {
    if (value) params.set(param, value);
  };
  set('location', setup.location);
  if (setup.stage !== '-') set('stage', setup.stage);
  set('cheese', setup.cheese);
  set('charm', setup.charm);
  if (setup.manual) {
    const { powerType, power, luck, attraction } = setup.manual;
    params.set('type', powerType);
    if (power !== undefined) params.set('power', String(power));
    if (luck !== undefined) params.set('luck', String(luck));
    if (attraction !== undefined) params.set('attraction', String(attraction));
  }
  set('bonuses', setup.bonuses?.join(','));
  set('weapon', setup.weapon);
  set('base', setup.base);
  if (setup.empowered) params.set('empowered', '1');
  if (!setup.goldenShield) params.set('gs', '0');
  if (setup.riftstalker) params.set('codex', '1');
  if (setup.bonusPower) params.set('bonus_power', String(setup.bonusPower));
  if (setup.bonusLuck) params.set('bonus_luck', String(setup.bonusLuck));
  for (const { key, param, kind } of EXTRA_PARAMS) {
    const value = setup.extras[key];
    if (value === undefined || value === '' || value === false) continue;
    params.set(param, kind === 'flag' ? '1' : String(value));
  }
  return params;
}
