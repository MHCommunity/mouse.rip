import {
  AcademicCapIcon,
  BoltIcon,
  CalendarDaysIcon,
  InformationCircleIcon,
  SwatchIcon,
  TableCellsIcon,
  WrenchIcon,
} from '@heroicons/react/20/solid';

/** The sections after Locations, in the header's order. */
export const primary = [
  ['tools', 'Tools', WrenchIcon],
  ['guides', 'Guides', AcademicCapIcon],
] as const;
/** Under More on a wide screen. The phone menu lists these after the others. */
export const more = [
  ['events', 'Events', CalendarDaysIcon],
  ['extensions', 'Extensions', BoltIcon],
  ['userscripts', 'Userscripts', SwatchIcon],
  ['spreadsheets', 'Spreadsheets', TableCellsIcon],
  ['about', 'About', InformationCircleIcon],
] as const;
export const sections = [...primary, ...more];

export const menuPaths = new Set(['/mice', '/items', '/locations', ...sections.map(([name]) => '/' + name)]);
