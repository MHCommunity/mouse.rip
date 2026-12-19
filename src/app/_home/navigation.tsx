'use client';

import { Wordmark } from '@/components/field-guide/wordmark';
import { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import { Bars3Icon, ChevronDownIcon, MapIcon, MapPinIcon, XMarkIcon } from '@heroicons/react/20/solid';
import { SearchButton } from '@/components/search/search-button';
import { GameImage } from '@/components/game-image';
import { Icon } from '@/components/icon';
import { Link } from '@/components/site-link';
import { loadMouseIndex } from '@/lib/client-index';
import { TOOL_PATHS } from '@/lib/tool-paths';
import regions from '@/data/locations.json';
import styles from './home.module.css';

const more = [
  ['/extensions', 'Extensions'],
  ['/userscripts', 'Userscripts'],
  ['/spreadsheets', 'Spreadsheets'],
  ['/mice/rankings', 'Mouse rankings'],
  ['/about', 'About'],
];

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
          {region.locations.map((location) => (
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
          ))}
        </div>
      ))}
    </div>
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
    <button className={styles.dice} type="button" disabled={status === 'loading'} onClick={roll}>
      <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path
          fillRule="evenodd"
          d="M3 1h14v2h2v14h-2v2H3v-2H1V3h2zm0 2v14h14V3zM5 5h3v3H5zm7 0h3v3h-3zM9 9h2v2H9zm-4 3h3v3H5zm7 0h3v3h-3z"
        />
      </svg>
      <span aria-live="polite">
        {status === 'loading' ? 'Loading…' : status === 'failed' ? 'Retry' : 'Random mouse'}
      </span>
    </button>
  );
}

function currentSection(pathname: string) {
  if (pathname === '/') return 'home';
  if (TOOL_PATHS.includes(pathname)) return 'tools';
  const root = pathname.split('/')[1];
  if (root === 'reference') return 'guides';
  if (root === 'regions') return 'locations';
  if (root === 'groups') return 'mice';
  if (['mice', 'items', 'locations', 'tools', 'guides'].includes(root)) return root;
  // Only pages in the More menu light it up. A missing page belongs to no section.
  if (more.some(([url]) => pathname === url || pathname.startsWith(url + '/'))) return 'more';
  return undefined;
}

export function Navigation() {
  const pathname = usePathname();
  const section = currentSection(pathname);
  const current = (name: string) => (section === name ? (pathname === `/${name}` ? 'page' : 'location') : undefined);
  return (
    <header className={styles.header}>
      <div className={styles.wrap}>
        <Link href="/" aria-label="mouse.rip home" className={styles.brand}>
          <Wordmark />
        </Link>
        <nav aria-label="Main" className={styles.desktop}>
          <Link href="/" aria-current={section === 'home' ? 'page' : undefined}>
            Home
          </Link>
          <Link href="/mice" aria-current={current('mice')}>
            Mice
          </Link>
          <Link href="/items" aria-current={current('items')}>
            Items
          </Link>
          <Popover>
            <PopoverButton aria-current={current('locations')}>
              Locations <ChevronDownIcon width={16} />
            </PopoverButton>
            <PopoverPanel className={styles.atlas}>
              <Locations />
            </PopoverPanel>
          </Popover>
          <Link href="/tools" aria-current={current('tools')}>
            Tools
          </Link>
          <Link href="/guides" aria-current={current('guides')}>
            Guides
          </Link>
          <Popover>
            <PopoverButton aria-current={current('more')}>
              More <ChevronDownIcon width={16} />
            </PopoverButton>
            <PopoverPanel className={styles.dropdown}>
              {more.map(([url, name]) => (
                <Link key={url} href={url} aria-current={pathname === url ? 'page' : undefined}>
                  {name}
                </Link>
              ))}
            </PopoverPanel>
          </Popover>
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
        <Popover as="nav" aria-label="Mobile" className={styles.mobile}>
          {({ open }) => (
            <>
              <PopoverButton aria-label={open ? 'Close navigation' : 'Open navigation'}>
                {open ? <XMarkIcon width={26} /> : <Bars3Icon width={26} />}
              </PopoverButton>
              <PopoverPanel className={styles.dropdown}>
                <Link href="/" aria-current={section === 'home' ? 'page' : undefined}>
                  Home
                </Link>
                <Link href="/mice" aria-current={current('mice')}>
                  Mice
                </Link>
                <Link href="/items" aria-current={current('items')}>
                  Items
                </Link>
                {/* Every location is about 3,500px tall on a phone, so the menu links to the directory instead. */}
                <Link href="/locations" aria-current={current('locations')}>
                  Locations
                </Link>
                <Link href="/tools" aria-current={current('tools')}>
                  Tools
                </Link>
                <Link href="/guides" aria-current={current('guides')}>
                  Guides
                </Link>
                {more.map(([url, name]) => (
                  <Link key={url} href={url} aria-current={pathname === url ? 'page' : undefined}>
                    {name}
                  </Link>
                ))}
              </PopoverPanel>
            </>
          )}
        </Popover>
      </div>
    </header>
  );
}
