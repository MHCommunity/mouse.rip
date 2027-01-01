import { THEME_COLORS } from '@/lib/theme';
import type { MetadataRoute } from 'next';

function shortcut(name: string, url: string, icon: string) {
  return {
    name,
    url,
    icons: [{ src: `/images/shortcuts/${icon}.png`, sizes: '192x192', type: 'image/png' }],
  };
}

export default function manifest(): MetadataRoute.Manifest {
  return {
    // Keep the identity of existing installs if the start URL changes.
    id: '/',
    name: 'mouse.rip: MouseHunt guides, tools, and resources',
    short_name: 'mouse.rip',
    description: 'MouseHunt guides, calculators, mice, and items.',
    start_url: '/',
    display: 'standalone',
    background_color: THEME_COLORS.light,
    theme_color: THEME_COLORS.light,
    icons: [
      { src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
      { src: '/images/logo.png', sizes: '512x512', type: 'image/png' },
      { src: '/android-chrome-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      shortcut('Catch rate', '/catch-rate-estimator', 'catch-rate'),
      shortcut('Minlucks', '/minlucks', 'minlucks'),
      shortcut('Timers', '/#timers-heading', 'timers'),
    ],
  };
}
