import { TOOL_PATHS } from '@/lib/tool-paths';
import {
  AcademicCapIcon,
  ArrowTrendingUpIcon,
  Battery50Icon,
  BeakerIcon,
  BoltIcon,
  BuildingOffice2Icon,
  CalendarDaysIcon,
  ChartBarIcon,
  ClockIcon,
  CloudIcon,
  Cog6ToothIcon,
  FireIcon,
  GiftIcon,
  HomeIcon,
  InformationCircleIcon,
  MagnifyingGlassIcon,
  MapIcon,
  MapPinIcon,
  MoonIcon,
  ScaleIcon,
  SparklesIcon,
  SwatchIcon,
  TableCellsIcon,
  TrophyIcon,
  WrenchIcon,
} from '@heroicons/react/20/solid';
import { CheeseIcon, MouseIcon } from './game-icons';

// Client components can import just their own icon without pulling in the full directory.
export const luckIcon = { icon: SparklesIcon, iconColor: 'green' } as const;
export const relicHunterIcon = { icon: MagnifyingGlassIcon, iconColor: 'amber' } as const;
export const floorsIcon = { icon: BuildingOffice2Icon, iconColor: 'sky' } as const;
export const essenceIcon = { icon: BeakerIcon, iconColor: 'violet' } as const;
export const pumpIcon = { icon: FireIcon, iconColor: 'orange' } as const;
export const powerIcon = { icon: BoltIcon, iconColor: 'violet' } as const;

export const pageIcons = {
  '/': { icon: HomeIcon, iconColor: 'emerald' },
  '/#timers-heading': { icon: ClockIcon, iconColor: 'sky' },
  '/mice': { icon: MouseIcon, iconColor: 'emerald' },
  '/items': { icon: CheeseIcon, iconColor: 'amber' },
  '/locations': { icon: MapPinIcon, iconColor: 'sky' },
  '/tools': { icon: WrenchIcon, iconColor: 'emerald' },
  '/guides': { icon: AcademicCapIcon, iconColor: 'pink' },
  '/extensions': { icon: BoltIcon, iconColor: 'cyan' },
  '/mousehunt-improved': { icon: BoltIcon, iconColor: 'cyan' },
  '/userscripts': { icon: SwatchIcon, iconColor: 'purple' },
  '/spreadsheets': { icon: TableCellsIcon, iconColor: 'blue' },
  '/catch-rate-estimator': { icon: ScaleIcon, iconColor: 'pink' },
  '/best-setup': { icon: TrophyIcon, iconColor: 'amber' },
  '/minlucks': luckIcon,
  '/map-planner': { icon: MapIcon, iconColor: 'sky' },
  '/rank-up-calculator': { icon: ArrowTrendingUpIcon, iconColor: 'violet' },
  '/trap-special-effects': { icon: Cog6ToothIcon, iconColor: 'slate' },
  '/relic-hunter': relicHunterIcon,
  '/about': { icon: InformationCircleIcon, iconColor: 'blue' },
  '/mice/rankings': { icon: ChartBarIcon, iconColor: 'emerald' },
  '/titles': { icon: TrophyIcon, iconColor: 'amber' },
  '/valour-rift-floors': floorsIcon,
  '/essence-calculator': essenceIcon,
  '/queso-pump-calculator': pumpIcon,
  '/moussu-picchu-calculator': { icon: CloudIcon, iconColor: 'sky' },
  '/floating-islands-calculator': { icon: CloudIcon, iconColor: 'sky' },
  '/bristle-woods-sand-calculator': { icon: ClockIcon, iconColor: 'violet' },
  '/fort-rox-calculator': { icon: MoonIcon, iconColor: 'violet' },
  '/furoma-rift-calculator': { icon: Battery50Icon, iconColor: 'emerald' },
  '/mouse-attraction': { icon: ChartBarIcon, iconColor: 'sky' },
  '/loot-drops': { icon: ChartBarIcon, iconColor: 'sky' },
  '/scavenger-map-planner': { icon: MapIcon, iconColor: 'sky' },
  '/map-clues': { icon: MapIcon, iconColor: 'sky' },
  '/maps-by-clue': { icon: MapIcon, iconColor: 'sky' },
  '/convertible-contents': { icon: GiftIcon, iconColor: 'sky' },
  '/convertibles-by-item': { icon: GiftIcon, iconColor: 'sky' },
  '/relic-hunter-history': { icon: ClockIcon, iconColor: 'sky' },
  '/event-countdown': { icon: CalendarDaysIcon, iconColor: 'sky' },
  '/mhct-stats': { icon: ChartBarIcon, iconColor: 'sky' },
} as const;

/** Match saved setups and recent pages to the same icon as their destination. */
export function pageIconFor(href: string) {
  if (!href.startsWith('/')) return;
  const path = Object.hasOwn(pageIcons, href) ? href : href.split(/[?#]/, 1)[0];
  if (Object.hasOwn(pageIcons, path)) return pageIcons[path as keyof typeof pageIcons];
  if (path.startsWith('/reference/power-types/')) return powerIcon;
  if (path.startsWith('/reference/')) return TOOL_PATHS.includes(path) ? pageIcons['/tools'] : pageIcons['/guides'];
  if (path.startsWith('/regions/') || path.startsWith('/locations/')) return pageIcons['/locations'];
  if (path.startsWith('/groups/') || path.startsWith('/mice/')) return pageIcons['/mice'];
  if (path.startsWith('/items/')) return pageIcons['/items'];
  if (path.startsWith('/guides/')) return pageIcons['/guides'];
  if (path.startsWith('/userscripts/')) return pageIcons['/userscripts'];
}
