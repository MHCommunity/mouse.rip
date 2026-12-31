import { encounterRequirement } from './encounter';
import { huntToolList } from './hunt-tools';
import environments from '@/data/generated/environments.json';
import titles from '@/data/generated/titles.json';
import relicHunterHints from '@/data/generated/relic-hunter-hints.json';
import resources from '@/data/resources.json';
import locations from '@/data/locations.json';
import trapEffects from '@/data/generated/trap-effects.json';
import userscripts from '@/data/userscripts.json';

import { Environment, LocationRegion, Resource, RelicHunterHints, Title, TrapEffectLocation } from '@/types';

export const browserStorageNote =
  'Your browser saves recent pages, trap setups, imported gear, and preferences on this device. Clearing site data removes them. Calculator links can include your setup and inputs.';

const huntResources: Resource[] = huntToolList.map(({ slug, title, description, alias }) => ({
  id: slug,
  name: title,
  description,
  url: '/' + slug,
  category: 'tool',
  tags: ['mhct', alias],
}));

export function getResources(): Resource[] {
  return [...resources, ...huntResources, ...userscripts];
}

// Environment IDs are game keys. Some bear little resemblance to the site's routes (desert_city is Muridae Market).
const environmentByName = new Map(environments.map((environment) => [environment.name, environment]));
const destinations = locations.flatMap((region) => region.locations);
const locationByEnvironment = new Map(
  destinations.map((location) => [environmentByName.get(location.name)?.id ?? location.id, location]),
);

export function getLocationForEnvironment(id: string) {
  return locationByEnvironment.get(id);
}

export function getLocation(id: string): Environment | undefined {
  const found = destinations.find((location) => location.id === id);
  if (!found) return undefined;
  const environment = environmentByName.get(found.name);
  return environment ? { ...environment, id: found.id, environmentId: environment.id } : found;
}

export function getLocations(): LocationRegion[] {
  return locations;
}

export function getResourcesByCategory(category: string): Resource[] {
  return getResources().filter((item) => item.category === 'all' || item.category === category);
}

const GUIDE_PATH_PREFIX = '/guides/';

export function getOnSiteGuides(): Resource[] {
  return getResources().filter((item) => item.category === 'guide' && item.url.startsWith(GUIDE_PATH_PREFIX));
}

export function getGuide(slug: string): Resource | undefined {
  return getOnSiteGuides().find((item) => item.url === `${GUIDE_PATH_PREFIX}${slug}`);
}

export function getResourcesForLocation(location: string): Resource[] {
  return getResources().filter((item) => item.locations?.includes('all') || item.locations?.includes(location));
}

export function getTitles(): Title[] {
  return [...(titles as Title[])].sort((a, b) => a.order - b.order);
}

// Show the bait exclusion wherever the sheet's guaranteed Ram catch appears.
const locationEffects = trapEffects.map((area) =>
  area.location_type === 'fort_rox'
    ? {
        ...area,
        effects: area.effects.map((row) =>
          row.items.some((item) => item.type === 'battering_ram_buster_weapon')
            ? { ...row, effect: `Always catches the Battering Ram. ${encounterRequirement('battering_ram_night')}` }
            : row,
        ),
      }
    : area,
);

export function getTrapEffects(): TrapEffectLocation[] {
  return locationEffects;
}

export function getRelicHunterHints(): RelicHunterHints {
  return relicHunterHints as RelicHunterHints;
}

export function getEnvironments(): Environment[] {
  return environments as Environment[];
}
