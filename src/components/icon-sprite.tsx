import {
  AcademicCapIcon,
  ArrowUpRightIcon,
  BoltIcon,
  ChevronRightIcon,
  HomeIcon,
  MagnifyingGlassIcon,
  QuestionMarkCircleIcon,
  SwatchIcon,
  TableCellsIcon,
  WrenchIcon,
} from '@heroicons/react/20/solid';
import React from 'react';

import { CheeseIcon, MouseIcon } from '@/components/game-icons';
import { DiscordIcon, GitHubIcon } from '@/components/social-icon';

function MenuIcon() {
  return (
    <svg viewBox="0 0 20 20">
      <path d="M2 6.75C2 6.33579 2.33579 6 2.75 6H17.25C17.6642 6 18 6.33579 18 6.75C18 7.16421 17.6642 7.5 17.25 7.5H2.75C2.33579 7.5 2 7.16421 2 6.75ZM2 13.25C2 12.8358 2.33579 12.5 2.75 12.5H17.25C17.6642 12.5 18 12.8358 18 13.25C18 13.6642 17.6642 14 17.25 14H2.75C2.33579 14 2 13.6642 2 13.25Z" />
    </svg>
  );
}

/**
 * The icons drawn on every page, served together as /icons.svg (see src/app/icons.svg/route.ts) and drawn with
 * <Icon>. All are 20×20. Their paths set no fill, so each takes its colour from the <svg> that draws it.
 */
export const SPRITE_ICONS = {
  'academic-cap': AcademicCapIcon,
  'arrow-up-right': ArrowUpRightIcon,
  bolt: BoltIcon,
  cheese: CheeseIcon,
  'chevron-right': ChevronRightIcon,
  discord: DiscordIcon,
  github: GitHubIcon,
  home: HomeIcon,
  'magnifying-glass': MagnifyingGlassIcon,
  menu: MenuIcon,
  mouse: MouseIcon,
  'question-mark-circle': QuestionMarkCircleIcon,
  swatch: SwatchIcon,
  'table-cells': TableCellsIcon,
  wrench: WrenchIcon,
};

export type IconName = keyof typeof SPRITE_ICONS;
