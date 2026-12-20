import type { Catalog } from './data.ts';

/** Iceberg stages come in a version for each of these bases; the stage picker shows one and the base picks. */
const BASE_STAGE_SUFFIX: Record<string, string> = {
  iceberg_boiler_base: 'Ultimate Iceberg',
  magnet_base: 'Magnet',
  hearthstone_base: 'Hearthstone',
  ultimate_iceberg_base: 'Ultimate Iceberg',
};
const SUFFIX = new RegExp(` \\((${Object.values(BASE_STAGE_SUFFIX).join('|')})\\)$`);

export function pickerStage(stage: string) {
  return stage.replace(SUFFIX, '');
}

/** The stage the data has for the picked stage and base: "Bombing Run (Magnet)" with a Magnet Base. */
export function resolveStage(catalog: Catalog, location: string, stage: string, base: string): string {
  const suffix = BASE_STAGE_SUFFIX[base];
  if (!suffix) return stage;
  const variant = `${stage} (${suffix})`;
  return catalog.populations.some((population) => population.location === location && population.stage === variant)
    ? variant
    : stage;
}
