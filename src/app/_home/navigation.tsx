'use client';

import { Wordmark } from '@/components/field-guide/wordmark';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  AcademicCapIcon,
  Bars3Icon,
  BoltIcon,
  CalendarDaysIcon,
  ChevronDownIcon,
  InformationCircleIcon,
  MapIcon,
  MapPinIcon,
  SwatchIcon,
  TableCellsIcon,
  WrenchIcon,
  XMarkIcon,
} from '@heroicons/react/20/solid';
import { SearchButton } from '@/components/search/search-button';
import { CheeseIcon, MouseIcon } from '@/components/game-icons';
import { GameImage } from '@/components/game-image';
import { Icon } from '@/components/icon';
import { Link } from '@/components/site-link';
import { loadMouseIndex } from '@/lib/client-index';
import { TOOL_PATHS } from '@/lib/tool-paths';
import regions from '@/data/locations.json';
import styles from './home.module.css';

/** The sections after Locations, in the header's order. */
const primary = [
  ['tools', 'Tools', WrenchIcon],
  ['guides', 'Guides', AcademicCapIcon],
] as const;
/** Under More on a wide screen. The phone menu lists these after the others. */
const more = [
  ['events', 'Events', CalendarDaysIcon],
  ['extensions', 'Extensions', BoltIcon],
  ['userscripts', 'Userscripts', SwatchIcon],
  ['spreadsheets', 'Spreadsheets', TableCellsIcon],
  ['about', 'About', InformationCircleIcon],
] as const;
const sections = [...primary, ...more];

type Region = (typeof regions)[number];

function LocationLinks({ region }: { region: Region }) {
  const pathname = usePathname();
  return region.locations.map((location) => (
    <Link
      key={location.id}
      href={`/locations/${location.id}`}
      aria-current={pathname === `/locations/${location.id}` ? 'page' : undefined}
    >
      {/* Skyport has a local map crop but no standalone location icon. */}
      <GameImage
        src={
          location.id === 'cerulean_skyport'
            ? '/images/locations/map/cerulean-skyport.jpg'
            : `/images/locations/${location.id}.png`
        }
        width={20}
        height={20}
        fallback={<MapPinIcon aria-hidden="true" />}
      />
      {location.name}
    </Link>
  ));
}

function Locations() {
  const pathname = usePathname();
  return (
    <div className={styles.locations}>
      <Link
        href="/locations"
        aria-current={pathname === '/locations' ? 'page' : undefined}
        className="mb-2 [column-span:all]"
      >
        <MapIcon aria-hidden="true" />
        All locations
      </Link>
      {regions.map((region) => (
        <div key={region.id}>
          <Link href={`/regions/${region.id}`} aria-current={pathname === `/regions/${region.id}` ? 'page' : undefined}>
            <MapPinIcon aria-hidden="true" />
            {region.name}
          </Link>
          <LocationLinks region={region} />
        </div>
      ))}
    </div>
  );
}

/**
 * Every location on a phone, a region at a time: listed in full they run to about 3,500px. The region of the page
 * that's open starts expanded.
 */
function RegionTree() {
  const pathname = usePathname();
  const here = (region: Region) =>
    pathname === `/regions/${region.id}` || region.locations.some((l) => pathname === `/locations/${l.id}`);
  return (
    <details className={styles.tree} open={regions.some(here) || undefined}>
      <summary>
        <MapPinIcon aria-hidden="true" />
        Locations
        <ChevronDownIcon aria-hidden="true" />
      </summary>
      <Link href="/locations" aria-current={pathname === '/locations' ? 'page' : undefined}>
        <MapIcon aria-hidden="true" />
        All locations
      </Link>
      {regions.map((region) => (
        <details key={region.id} open={here(region) || undefined}>
          <summary>
            {region.name}
            <small>{region.locations.length}</small>
            <ChevronDownIcon aria-hidden="true" />
          </summary>
          <Link href={`/regions/${region.id}`} aria-current={pathname === `/regions/${region.id}` ? 'page' : undefined}>
            <MapPinIcon aria-hidden="true" />
            {region.name} region
          </Link>
          <LocationLinks region={region} />
        </details>
      ))}
    </details>
  );
}

function RandomMouse() {
  const router = useRouter();
  const [status, setStatus] = useState<'idle' | 'loading' | 'failed'>('idle');
  async function roll() {
    setStatus('loading');
    try {
      const mice = await loadMouseIndex();
      const mouse = mice[Math.floor(Math.random() * mice.length)];
      router.push(`/mice/${mouse.type.replaceAll('_', '-')}`);
      setStatus('idle');
    } catch {
      setStatus('failed');
    }
  }
  return (
    <button
      // The primary button's classes, written out: importing ui/button here would put tailwind-merge in every
      // page's scripts.
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-(--radius-control) bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors duration-(--speed) hover:bg-(--primary-hover) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:bg-(--primary-hover) disabled:cursor-not-allowed disabled:opacity-60 [&_svg]:size-4 ${styles.dice}`}
      type="button"
      disabled={status === 'loading'}
      onClick={roll}
    >
      <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path
          fillRule="evenodd"
          d="M3 1h14v2h2v14h-2v2H3v-2H1V3h2zm0 2v14h14V3zM5 5h3v3H5zm7 0h3v3h-3zM9 9h2v2H9zm-4 3h3v3H5zm7 0h3v3h-3z"
        />
      </svg>
      <span aria-live="polite">
        {status === 'loading' ? 'Loading…' : status === 'failed' ? 'Try again' : 'Random mouse'}
      </span>
    </button>
  );
}

/**
 * A button that shows a panel of links under it. Escape closes it and puts focus back on the button; a click or a
 * Tab that lands outside closes it, and so does following one of its links.
 *
 * Written here instead of using Headless UI's Popover: the header is on every page, and these three menus were
 * most of what brought that library into every page's scripts.
 */
function Menu({
  as: Wrapper = 'div',
  label,
  button,
  current,
  className,
  panelClassName,
  scrim,
  children,
}: {
  as?: 'div' | 'nav';
  /** Names the wrapper when it's a <nav>. */
  label?: string;
  /** The button's contents, given whether the menu is open. */
  button: (open: boolean) => { content: ReactNode; name?: string };
  current?: 'page' | 'location';
  className?: string;
  panelClassName: string;
  /** Dims the page under the panel. A press on the dimmed page closes the menu. */
  scrim?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const pathname = usePathname();

  // Following a link in the panel leaves it open over the new page otherwise.
  const [openedOn, setOpenedOn] = useState(pathname);
  if (open && openedOn !== pathname) setOpen(false);

  useEffect(() => {
    if (!open) return;
    // The dimmed page under the phone menu is inside the wrapper, and counts as outside it.
    const outside = (event: Event) => {
      if (!(event.target instanceof Element)) return;
      if (!wrapper.current?.contains(event.target) || event.target.hasAttribute('data-menu-scrim')) setOpen(false);
    };
    // A link to the page already open doesn't change the address, so the check above wouldn't close the menu.
    const followed = (event: Event) => {
      if (event.target instanceof Element && event.target.closest('[data-menu-panel] a')) setOpen(false);
    };
    // focusin covers Tab leaving the panel, and anything that takes focus itself, such as the search dialog.
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('click', followed);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('click', followed);
    };
  }, [open]);

  const { content, name } = button(open);
  return (
    <Wrapper
      ref={wrapper as never}
      aria-label={label}
      className={className}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        event.stopPropagation();
        setOpen(false);
        toggle.current?.focus();
      }}
    >
      <button
        ref={toggle}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-current={current}
        aria-label={name}
        onClick={(event) => {
          // Safari doesn't focus a button that is clicked, and Escape is only heard from inside the menu.
          event.currentTarget.focus();
          setOpenedOn(pathname);
          setOpen(!open);
        }}
      >
        {content}
      </button>
      {open && scrim && <div data-menu-scrim="" className={styles.scrim} />}
      {open && (
        <div id={panelId} data-menu-panel="" className={panelClassName}>
          {children}
        </div>
      )}
    </Wrapper>
  );
}

function currentSection(pathname: string) {
  if (pathname === '/') return 'home';
  if (TOOL_PATHS.includes(pathname)) return 'tools';
  const root = pathname.split('/')[1];
  if (root === 'reference') return 'guides';
  if (root === 'regions') return 'locations';
  if (root === 'groups') return 'mice';
  if (root === 'mousehunt-improved') return 'extensions';
  // A missing page belongs to no section.
  if (['mice', 'items', 'locations'].includes(root) || sections.some(([name]) => name === root)) return root;
  return undefined;
}

export function Navigation() {
  const pathname = usePathname();
  const section = currentSection(pathname);
  const current = (name: string) => (section === name ? (pathname === `/${name}` ? 'page' : 'location') : undefined);
  return (
    <header className={styles.header}>
      <div className={styles.wrap}>
        <Link
          href="/"
          aria-label="mouse.rip home"
          aria-current={section === 'home' ? 'page' : undefined}
          className={styles.brand}
        >
          <Wordmark />
        </Link>
        <nav aria-label="Main" className={styles.desktop}>
          <Link href="/mice" aria-current={current('mice')}>
            Mice
          </Link>
          <Link href="/items" aria-current={current('items')}>
            Items
          </Link>
          <Menu
            current={current('locations')}
            panelClassName={styles.atlas}
            button={() => ({
              content: (
                <>
                  Locations <ChevronDownIcon width={16} aria-hidden="true" />
                </>
              ),
            })}
          >
            <Locations />
          </Menu>
          {primary.map(([name, label]) => (
            <Link key={name} href={`/${name}`} aria-current={current(name)}>
              {label}
            </Link>
          ))}
          <Menu
            current={more.some(([name]) => name === section) ? 'location' : undefined}
            panelClassName={styles.dropdown}
            button={() => ({
              content: (
                <>
                  More <ChevronDownIcon width={16} aria-hidden="true" />
                </>
              ),
            })}
          >
            {more.map(([name, label, Glyph]) => (
              <Link key={name} href={`/${name}`} aria-current={current(name)}>
                <Glyph aria-hidden="true" />
                {label}
              </Link>
            ))}
          </Menu>
        </nav>
        {section === 'home' ? (
          <>
            <div className={styles.social}>
              <a href="https://discord.gg/mousehunt" aria-label="Discord">
                <Icon name="discord" />
              </a>
              <a href="https://github.com/MHCommunity" aria-label="GitHub">
                <Icon name="github" />
              </a>
            </div>
            <RandomMouse />
          </>
        ) : (
          <SearchButton className={styles.lookup} />
        )}
        <Menu
          as="nav"
          label="Mobile"
          className={styles.mobile}
          panelClassName={styles.dropdown}
          scrim
          button={(open) => ({
            name: open ? 'Close navigation' : 'Open navigation',
            content: open ? <XMarkIcon width={26} aria-hidden="true" /> : <Bars3Icon width={26} aria-hidden="true" />,
          })}
        >
          <Link href="/mice" aria-current={current('mice')}>
            <MouseIcon aria-hidden="true" />
            Mice
          </Link>
          <Link href="/items" aria-current={current('items')}>
            <CheeseIcon aria-hidden="true" />
            Items
          </Link>
          <RegionTree />
          {sections.map(([name, label, Glyph]) => (
            <Link key={name} href={`/${name}`} aria-current={current(name)}>
              <Glyph aria-hidden="true" />
              {label}
            </Link>
          ))}
          <div className={styles.community}>
            <a href="https://discord.gg/mousehunt" target="_blank" rel="noopener noreferrer">
              <Icon name="discord" />
              Discord
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            <a href="https://github.com/MHCommunity" target="_blank" rel="noopener noreferrer">
              <Icon name="github" />
              GitHub
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </div>
        </Menu>
      </div>
    </header>
  );
}
