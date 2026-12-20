// Compiled outside the repo against the installed tarball, without the site's aliases or ambient types.
import { bestSetups, shownScore } from 'mousehunt-catch-rate/best-setup';
import { CODEXES } from 'mousehunt-catch-rate/bonuses';
import { buildCatalog, type RawCatchRateData } from 'mousehunt-catch-rate/data';
import { catchRate, estimate, type Setup } from 'mousehunt-catch-rate/engine';
import { CHEESE_BASE_ATTRACTION } from 'mousehunt-catch-rate/special';
import { pickerStage } from 'mousehunt-catch-rate/stages';
import raw from './catch-rate.json' with { type: 'json' };

if (catchRate(1, 1000, 0, 1000) !== 0.5 || !CODEXES.length || !CHEESE_BASE_ATTRACTION.cheddar_cheese) {
  throw new Error('Missing catch formula or game constants');
}

const catalog = buildCatalog(raw as unknown as RawCatchRateData);
const setup: Setup = {
  location: 'meadow',
  stage: pickerStage('-'),
  cheese: 'cheddar_cheese',
  weapon: 'tacky_glue_trap_weapon',
  base: 'wooden_base',
  charm: '',
  goldenShield: false,
  riftstalker: false,
  bonusPower: 0,
  bonusLuck: 0,
  extras: {},
};
const gear = { weapons: [setup.weapon], bases: [setup.base], charms: [] };
const goal = { kind: 'catchRate' } as const;
const [best] = bestSetups(setup, catalog, gear, goal);
const result = estimate(setup, catalog);
if (!result || !best || best.catchRate !== result.overall.catchRate || !(shownScore(best, goal) > 0)) {
  throw new Error('Best Setup and the catch rate estimator disagree');
}
