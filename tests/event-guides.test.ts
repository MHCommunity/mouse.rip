/**
 * The event guides link to mouse, item, and location pages by slug, and to the event pages under /events. Every
 * slug must name something in the game data or an event page, and every guide must say which year it describes.
 */
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { getGameItemBySlug, getMouseBySlug } from '@/lib/game-data';
import { getLocation } from '@/lib/site-data';
import { getEventBySlug } from '@/lib/event-records';
import { getEventArea } from '@/lib/event-locations';

const EVENT_GUIDES = [
  'birthday',
  'halloween',
  'kings-giveaway',
  'lunar-new-year',
  'spring-egg-hunt',
  'treasure-map-mega-party',
  'valentines',
];

const body = (slug: string) => readFileSync(join(process.cwd(), 'src/content/guides', `${slug}.md`), 'utf8');
const links = (text: string) => [...text.matchAll(/\]\((\/[^)\s]*)\)/g)].map((match) => match[1]);

describe('event guides', () => {
  test.each(EVENT_GUIDES)('%s links only to pages that exist', (slug) => {
    const broken = links(body(slug)).filter((href) => {
      const [, section, id] = href.split(/[?#]/)[0].split('/');
      switch (section) {
        case 'mice':
          return !getMouseBySlug(id);
        case 'items':
          return !getGameItemBySlug(id);
        case 'locations':
          return !getLocation(id) && !getEventArea(id);
        case 'events':
          return !getEventBySlug(id);
        default:
          return false;
      }
    });
    expect(broken).toEqual([]);
  });

  test.each(EVENT_GUIDES)('%s names the year it describes and cites MHWiki', (slug) => {
    const text = body(slug);
    expect(text).toMatch(/\b202[4-6]\b/);
    expect(text).toContain('https://mhwiki.hitgrab.com/wiki/index.php/');
  });

  test.each(EVENT_GUIDES)('%s follows the house style', (slug) => {
    const text = body(slug);
    expect(text).not.toContain('·');
    expect(text).not.toContain('—');
  });
});
