'use client';
import { usePathname } from 'next/navigation';
import React, { useId, useState, type ReactNode } from 'react';
import { preconnect } from 'react-dom';

import { Navbar, NavbarItem, NavbarSection, NavbarSpacer } from '@/components/navbar';
import {
  Sidebar,
  SidebarBody,
  SidebarDivider,
  SidebarHeader,
  SidebarHeading,
  SidebarItem,
  SidebarLabel,
  SidebarSection,
} from '@/components/sidebar';
import { Logo } from '@/components/logo';
import { SidebarLayout } from '@/components/sidebar-layout';
import { SearchProvider } from '@/components/search/search-context';
import { SearchButton } from '@/components/search/search-button';
import { Footer } from '@/components/footer';
import { PrefetchOnIntent } from '@/components/prefetch-on-intent';

// Imported directly: going through @/lib/site-data would bundle every site
// dataset into this client component, and so into every page.
import locationsData from '@/data/locations.json';
import type { LocationRegion } from '@/types';

import {
  AcademicCapIcon,
  BoltIcon,
  ChevronRightIcon,
  HomeIcon,
  QuestionMarkCircleIcon,
  SwatchIcon,
  TableCellsIcon,
  WrenchIcon,
} from '@heroicons/react/20/solid';
import { CheeseIcon, MouseIcon } from '@/components/game-icons';
import { DiscordIcon, GitHubIcon } from '@/components/social-icon';
import { Avatar } from '@/components/avatar';
import { locationImageUrl } from '@/lib/image-urls';
import { TOOL_PATHS } from '@/lib/tool-paths';

const locations = locationsData as LocationRegion[];

/**
 * One region of locations, collapsed unless the current page is inside it, so the
 * sidebar isn't 70 links long. The current region opens itself on arrival, but
 * can still be collapsed.
 */
function LocationRegionGroup({ region, pathname }: { region: LocationRegion; pathname: string }) {
  const containsCurrent = region.locations.some((location) => pathname === `/locations/${location.id}`);
  const [expanded, setExpanded] = useState(containsCurrent);
  const [wasCurrent, setWasCurrent] = useState(containsCurrent);
  if (containsCurrent !== wasCurrent) {
    setWasCurrent(containsCurrent);
    if (containsCurrent) setExpanded(true);
  }
  // The desktop sidebar and the mobile drawer each render this, so the ID must be per instance.
  const listId = useId();

  return (
    <div>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={listId}
        onClick={() => setExpanded(!expanded)}
        // Styles the chevron, name and count too, and turns the chevron when open: see styles.css.
        className="sidebar-region-toggle"
      >
        <ChevronRightIcon aria-hidden="true" />
        <span>{region.name}</span>
        <span>{region.locations.length}</span>
      </button>
      {expanded && (
        <div id={listId} className="mb-2 ml-3 border-l border-zinc-950/5 pl-1 dark:border-white/10">
          {region.locations.map((location) => (
            <SidebarItem
              key={location.id}
              href={`/locations/${location.id}`}
              current={pathname === `/locations/${location.id}`}
              className="rounded-md"
            >
              <Avatar slot="icon" src={locationImageUrl(location.id)} alt="" square />
              <SidebarLabel>{location.name}</SidebarLabel>
            </SidebarItem>
          ))}
        </div>
      )}
    </div>
  );
}

interface ApplicationLayoutProps {
  children: ReactNode;
}

export function ApplicationLayout({ children }: ApplicationLayoutProps) {
  const pathname = usePathname();
  // Nearly every page's art comes from the image host; opening the connection early takes a round trip off the
  // first image.
  preconnect('https://i.mouse.rip');

  return (
    <SearchProvider>
      <PrefetchOnIntent />
      <SidebarLayout
        footer={<Footer />}
        navbar={
          <Navbar>
            <NavbarSection>
              {/* The logo is the home link; a current-page underline beneath it reads as a stray rule. */}
              <NavbarItem href="/" aria-label="mouse.rip home">
                <Logo />
                <span className="text-xl text-pink-800 hover:text-pink-900 min-[360px]:text-2xl dark:text-pink-200 dark:hover:text-pink-300">
                  mouse.rip
                </span>
              </NavbarItem>
            </NavbarSection>
            <NavbarSpacer />
            {/* The home page leads with its own search field; a second one up here only splits attention. */}
            {pathname !== '/' && (
              <NavbarSection>
                <SearchButton className="w-auto" />
              </NavbarSection>
            )}
          </Navbar>
        }
        sidebar={
          <Sidebar>
            <SidebarHeader>
              <SidebarItem href="/" aria-label="mouse.rip home">
                <Logo aria-hidden="true" />
                <SidebarLabel className="rounded text-2xl text-pink-800 hover:text-pink-900 focus:ring-2 focus:ring-pink-500 focus:outline-hidden dark:text-pink-200 dark:hover:text-pink-300">
                  mouse.rip
                </SidebarLabel>
              </SidebarItem>
            </SidebarHeader>

            <SidebarBody>
              {pathname !== '/' && (
                <div className="px-2 pb-2">
                  <SearchButton className="w-full" />
                </div>
              )}
              <SidebarSection>
                <SidebarItem href="/" current={pathname === '/'}>
                  <HomeIcon aria-hidden="true" />
                  <SidebarLabel>Home</SidebarLabel>
                </SidebarItem>
                <SidebarItem
                  href="/guides"
                  // Titles and trap effects are listed on the Guides page, so Guides stays lit there.
                  current={
                    pathname.startsWith('/guide') ||
                    pathname.startsWith('/titles') ||
                    pathname.startsWith('/trap-special-effects')
                  }
                >
                  <AcademicCapIcon aria-hidden="true" />
                  <SidebarLabel>Guides</SidebarLabel>
                </SidebarItem>
                <SidebarItem href="/extensions" current={pathname.startsWith('/extension')}>
                  <BoltIcon aria-hidden="true" />
                  <SidebarLabel>Extensions</SidebarLabel>
                </SidebarItem>
                <SidebarItem
                  href="/tools"
                  current={pathname === '/tools' || pathname.startsWith('/tools/') || TOOL_PATHS.includes(pathname)}
                >
                  <WrenchIcon aria-hidden="true" />
                  <SidebarLabel>Tools</SidebarLabel>
                </SidebarItem>
                <SidebarItem href="/spreadsheets" current={pathname.startsWith('/spreadsheet')}>
                  <TableCellsIcon aria-hidden="true" />
                  <SidebarLabel>Spreadsheets</SidebarLabel>
                </SidebarItem>
                <SidebarItem href="/userscripts" current={pathname.startsWith('/userscript')}>
                  <SwatchIcon aria-hidden="true" />
                  <SidebarLabel>Userscripts</SidebarLabel>
                </SidebarItem>
                <SidebarItem
                  href="/mice"
                  current={
                    pathname.startsWith('/mice') || pathname.startsWith('/mouse') || pathname.startsWith('/groups')
                  }
                >
                  <MouseIcon aria-hidden="true" />
                  <SidebarLabel>Mice</SidebarLabel>
                </SidebarItem>
                <SidebarItem href="/items" current={pathname.startsWith('/item')}>
                  <CheeseIcon aria-hidden="true" />
                  <SidebarLabel>Items</SidebarLabel>
                </SidebarItem>
              </SidebarSection>

              <SidebarSection>
                <SidebarHeading>Locations</SidebarHeading>
                {locations.map((region) => (
                  <LocationRegionGroup key={region.id} region={region} pathname={pathname} />
                ))}
              </SidebarSection>

              <SidebarDivider />
              <SidebarSection>
                <SidebarItem href="/about" current={pathname.startsWith('/about')}>
                  <QuestionMarkCircleIcon aria-hidden="true" />
                  <SidebarLabel>About</SidebarLabel>
                </SidebarItem>
                <SidebarItem href="https://github.com/MHCommunity" target="_blank" rel="noopener noreferrer">
                  <GitHubIcon />
                  <SidebarLabel>
                    GitHub<span className="sr-only"> (opens in a new tab)</span>
                  </SidebarLabel>
                </SidebarItem>
                <SidebarItem href="https://discord.gg/mousehunt" target="_blank" rel="noopener noreferrer">
                  <DiscordIcon />
                  <SidebarLabel>
                    Discord<span className="sr-only"> (opens in a new tab)</span>
                  </SidebarLabel>
                </SidebarItem>
              </SidebarSection>
            </SidebarBody>
          </Sidebar>
        }
      >
        {children}
      </SidebarLayout>
    </SearchProvider>
  );
}
