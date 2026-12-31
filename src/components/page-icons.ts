import { TOOL_PATHS } from '@/lib/tool-paths';
import {
  AcademicCapIcon,
  ArchiveBoxIcon,
  ArrowTrendingUpIcon,
  BanknotesIcon,
  Battery50Icon,
  BeakerIcon,
  BoltIcon,
  BuildingOffice2Icon,
  CalendarDaysIcon,
  ChartBarIcon,
  ClockIcon,
  CloudIcon,
  CodeBracketIcon,
  Cog6ToothIcon,
  FireIcon,
  GiftIcon,
  HomeIcon,
  InformationCircleIcon,
  LifebuoyIcon,
  MagnifyingGlassIcon,
  MapIcon,
  MapPinIcon,
  MoonIcon,
  PresentationChartLineIcon,
  ScaleIcon,
  ShoppingCartIcon,
  SparklesIcon,
  SwatchIcon,
  TableCellsIcon,
  TrophyIcon,
  WrenchIcon,
} from '@heroicons/react/20/solid';
import { CheeseIcon, MouseIcon } from './game-icons';

// Client components can import just their own icon without pulling in the full directory.
export const luckIcon = { icon: SparklesIcon } as const;
export const relicHunterIcon = { icon: MagnifyingGlassIcon } as const;
export const floorsIcon = { icon: BuildingOffice2Icon } as const;
export const essenceIcon = { icon: BeakerIcon } as const;
export const pumpIcon = { icon: FireIcon } as const;
export const powerIcon = { icon: BoltIcon } as const;

export const pageIcons = {
  '/': { icon: HomeIcon },
  '/#timers-heading': { icon: ClockIcon },
  '/mice': { icon: MouseIcon },
  '/items': { icon: CheeseIcon },
  '/locations': { icon: MapPinIcon },
  '/tools': { icon: WrenchIcon },
  '/guides': { icon: AcademicCapIcon },
  '/extensions': { icon: BoltIcon },
  '/mousehunt-improved': { icon: BoltIcon },
  '/userscripts': { icon: SwatchIcon },
  '/spreadsheets': { icon: TableCellsIcon },
  '/catch-rate-estimator': { icon: ScaleIcon },
  '/best-setup': { icon: TrophyIcon },
  '/upgrade-planner': { icon: ShoppingCartIcon },
  '/cheese-cost-calculator': { icon: ScaleIcon },
  '/profit-per-hunt': { icon: BanknotesIcon },
  '/crown-planner': { icon: TrophyIcon },
  '/minlucks': luckIcon,
  '/map-planner': { icon: MapIcon },
  '/item-farming-planner': { icon: ArchiveBoxIcon },
  '/rank-up-calculator': { icon: ArrowTrendingUpIcon },
  '/trap-special-effects': { icon: Cog6ToothIcon },
  '/relic-hunter': relicHunterIcon,
  '/golem-planner': { icon: GiftIcon },
  '/events': { icon: CalendarDaysIcon },
  '/agents': { icon: CodeBracketIcon },
  '/about': { icon: InformationCircleIcon },
  '/mice/rankings': { icon: ChartBarIcon },
  '/titles': { icon: TrophyIcon },
  '/valour-rift-floors': floorsIcon,
  '/valour-rift-simulator': { icon: PresentationChartLineIcon },
  '/essence-calculator': essenceIcon,
  '/queso-pump-calculator': pumpIcon,
  '/moussu-picchu-calculator': { icon: CloudIcon },
  '/floating-islands-calculator': { icon: CloudIcon },
  '/bristle-woods-sand-calculator': { icon: ClockIcon },
  '/fort-rox-calculator': { icon: MoonIcon },
  '/furoma-rift-calculator': { icon: Battery50Icon },
  '/fiery-warpath-calculator': pumpIcon,
  '/sunken-city-calculator': { icon: LifebuoyIcon },
  '/bountiful-beanstalk-calculator': { icon: CloudIcon },
  '/mouse-attraction': { icon: ChartBarIcon },
  '/loot-drops': { icon: ChartBarIcon },
  '/scavenger-map-planner': { icon: MapIcon },
  '/map-clues': { icon: MapIcon },
  '/maps-by-clue': { icon: MapIcon },
  '/convertible-contents': { icon: GiftIcon },
  '/convertibles-by-item': { icon: GiftIcon },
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
  if (path.startsWith('/events/')) return pageIcons['/events'];
  if (path.startsWith('/userscripts/')) return pageIcons['/userscripts'];
}
