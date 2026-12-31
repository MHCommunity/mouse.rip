import { headingSlug as headingId } from './heading-id';
import { getOnSiteGuides } from './site-data';

// Bundled as text rather than read from disk, so pages rendered on the Worker (which has no file system) get them
// too. Bun reads `type`, Turbopack reads `turbopackModuleType`. A test checks every on-site guide is listed here.
import birthday from '@/content/guides/birthday.md' with { type: 'text', turbopackModuleType: 'text' };
import bountifulBeanstalk from '@/content/guides/bountiful-beanstalk.md' with {
  type: 'text',
  turbopackModuleType: 'text',
};
import bristleWoodsRift from '@/content/guides/bristle-woods-rift.md' with {
  type: 'text',
  turbopackModuleType: 'text',
};
import cheeseCrafting from '@/content/guides/cheese-crafting.md' with { type: 'text', turbopackModuleType: 'text' };
import floatingIslands from '@/content/guides/floating-islands.md' with { type: 'text', turbopackModuleType: 'text' };
import folkloreForest from '@/content/guides/folklore-forest.md' with { type: 'text', turbopackModuleType: 'text' };
import fortRox from '@/content/guides/fort-rox.md' with { type: 'text', turbopackModuleType: 'text' };
import furomaRift from '@/content/guides/furoma-rift.md' with { type: 'text', turbopackModuleType: 'text' };
import greatWinterHunt from '@/content/guides/great-winter-hunt.md' with { type: 'text', turbopackModuleType: 'text' };
import halloween from '@/content/guides/halloween.md' with { type: 'text', turbopackModuleType: 'text' };
import jungleOfDreadPeppers from '@/content/guides/jungle-of-dread-peppers.md' with {
  type: 'text',
  turbopackModuleType: 'text',
};
import kingsGauntlet from '@/content/guides/kings-gauntlet.md' with { type: 'text', turbopackModuleType: 'text' };
import kingsGiveaway from '@/content/guides/kings-giveaway.md' with { type: 'text', turbopackModuleType: 'text' };
import labyrinthAndZokor from '@/content/guides/labyrinth-and-zokor.md' with {
  type: 'text',
  turbopackModuleType: 'text',
};
import lunarNewYear from '@/content/guides/lunar-new-year.md' with { type: 'text', turbopackModuleType: 'text' };
import moussuPicchu from '@/content/guides/moussu-picchu.md' with { type: 'text', turbopackModuleType: 'text' };
import progressionChecklist from '@/content/guides/progression-checklist.md' with {
  type: 'text',
  turbopackModuleType: 'text',
};
import quesoCanyon from '@/content/guides/queso-canyon.md' with { type: 'text', turbopackModuleType: 'text' };
import rankProgression from '@/content/guides/rank-progression.md' with { type: 'text', turbopackModuleType: 'text' };
import riftProgression from '@/content/guides/rift-progression.md' with { type: 'text', turbopackModuleType: 'text' };
import sandtailDesert from '@/content/guides/sandtail-desert.md' with { type: 'text', turbopackModuleType: 'text' };
import seasonalGarden from '@/content/guides/seasonal-garden-and-zugzwangs-tower.md' with {
  type: 'text',
  turbopackModuleType: 'text',
};
import springEggHunt from '@/content/guides/spring-egg-hunt.md' with { type: 'text', turbopackModuleType: 'text' };
import sunkenCity from '@/content/guides/sunken-city.md' with { type: 'text', turbopackModuleType: 'text' };
import trapProgression from '@/content/guides/trap-progression.md' with { type: 'text', turbopackModuleType: 'text' };
import treasureMapMegaParty from '@/content/guides/treasure-map-mega-party.md' with {
  type: 'text',
  turbopackModuleType: 'text',
};
import treasureMaps from '@/content/guides/treasure-maps.md' with { type: 'text', turbopackModuleType: 'text' };
import valentines from '@/content/guides/valentines.md' with { type: 'text', turbopackModuleType: 'text' };
import valourRift from '@/content/guides/valour-rift.md' with { type: 'text', turbopackModuleType: 'text' };
import valourRiftPrestigePush from '@/content/guides/valour-rift-prestige-push.md' with {
  type: 'text',
  turbopackModuleType: 'text',
};
import valourRiftUpgrades from '@/content/guides/valour-rift-upgrades-and-simulators.md' with {
  type: 'text',
  turbopackModuleType: 'text',
};

/** Each on-site guide's Markdown, by slug. */
export const GUIDE_BODIES: Record<string, string> = {
  birthday,
  'bountiful-beanstalk': bountifulBeanstalk,
  'bristle-woods-rift': bristleWoodsRift,
  'cheese-crafting': cheeseCrafting,
  'floating-islands': floatingIslands,
  'folklore-forest': folkloreForest,
  'fort-rox': fortRox,
  'furoma-rift': furomaRift,
  'great-winter-hunt': greatWinterHunt,
  halloween,
  'jungle-of-dread-peppers': jungleOfDreadPeppers,
  'kings-gauntlet': kingsGauntlet,
  'kings-giveaway': kingsGiveaway,
  'labyrinth-and-zokor': labyrinthAndZokor,
  'lunar-new-year': lunarNewYear,
  'moussu-picchu': moussuPicchu,
  'progression-checklist': progressionChecklist,
  'queso-canyon': quesoCanyon,
  'rank-progression': rankProgression,
  'rift-progression': riftProgression,
  'sandtail-desert': sandtailDesert,
  'seasonal-garden-and-zugzwangs-tower': seasonalGarden,
  'spring-egg-hunt': springEggHunt,
  'sunken-city': sunkenCity,
  'trap-progression': trapProgression,
  'treasure-map-mega-party': treasureMapMegaParty,
  'treasure-maps': treasureMaps,
  valentines,
  'valour-rift': valourRift,
  'valour-rift-prestige-push': valourRiftPrestigePush,
  'valour-rift-upgrades-and-simulators': valourRiftUpgrades,
};

/** The pages a guide can mention, by the first part of their path. */
export type MentionKind = 'items' | 'mice' | 'locations';

export interface GuideLink {
  kind: MentionKind;
  slug: string;
  /** The `##` or `###` section the link sits under, with the id the rendered heading gets. */
  section?: { id: string; title: string };
}

export interface GuideMention {
  guide: { slug: string; name: string; href: string };
  /** The sections that mention the page, in the guide's order. Empty when the link is above the first heading. */
  sections: { id: string; title: string }[];
}

const LINK = /\]\(\/(items|mice|locations)\/([a-z0-9-]+)[^)]*\)/g;

/** A heading's text as the guide page renders it: links reduced to their text, emphasis marks dropped. */
const headingText = (line: string) =>
  line
    .replace(/^#+\s+/, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`]/g, '')
    .trim();

/** The ids of a guide's `##` and `###` sections, so a link to one can check it's there. */
export function guideSectionIds(body: string): Set<string> {
  const ids = new Set<string>();
  let fenced = false;
  for (const line of body.split('\n')) {
    if (line.startsWith('```')) fenced = !fenced;
    if (fenced || !/^#{2,3}\s/.test(line)) continue;
    const id = headingId(headingText(line));
    if (id) ids.add(id);
  }
  return ids;
}

/** Every link from a guide to an item, mouse, or location page, with the section it sits under. */
export function parseGuideLinks(body: string): GuideLink[] {
  const links: GuideLink[] = [];
  let section: GuideLink['section'];
  let fenced = false;
  for (const line of body.split('\n')) {
    if (line.startsWith('```')) fenced = !fenced;
    if (fenced) continue;
    if (/^#{2,3}\s/.test(line)) {
      const title = headingText(line);
      const id = headingId(title);
      section = id ? { id, title } : undefined;
    }
    for (const match of line.matchAll(LINK)) {
      links.push({ kind: match[1] as MentionKind, slug: match[2], ...(section && { section }) });
    }
  }
  return links;
}

/** Which guides link to each page: "items/rift-base" → the guides and the sections they mention it in. */
export function indexGuideMentions(
  guides: { slug: string; name: string; href: string; body: string }[],
): Map<string, GuideMention[]> {
  const index = new Map<string, GuideMention[]>();
  for (const { body, ...guide } of guides) {
    for (const link of parseGuideLinks(body)) {
      const key = `${link.kind}/${link.slug}`;
      const mentions = index.get(key) ?? [];
      let mention = mentions.find((entry) => entry.guide.slug === guide.slug);
      if (!mention) {
        mention = { guide, sections: [] };
        mentions.push(mention);
        index.set(key, mentions);
      }
      if (link.section && !mention.sections.some((section) => section.id === link.section!.id))
        mention.sections.push(link.section);
    }
  }
  return index;
}

let mentions: Map<string, GuideMention[]> | undefined;

/** The on-site guides that link to an item, mouse, or location page, in the order /guides lists them. */
export function guideMentions(kind: MentionKind, slug: string): GuideMention[] {
  mentions ??= indexGuideMentions(
    getOnSiteGuides().flatMap(({ name, url }) => {
      const guideSlug = url.slice('/guides/'.length);
      const body = GUIDE_BODIES[guideSlug];
      return body === undefined ? [] : [{ slug: guideSlug, name, href: url, body }];
    }),
  );
  return mentions.get(`${kind}/${slug}`) ?? [];
}
