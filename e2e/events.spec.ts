import { EVENTS } from '../src/lib/event-records';
import { expect, test } from './fixtures';

const slug = (id: string) => id.replaceAll('_', '-');

test('only deeper pages show a breadcrumb trail', async ({ page }) => {
  const trail = page.getByRole('navigation', { name: 'Breadcrumb' });
  await page.goto('/events');
  await expect(trail).toHaveCount(0);
  const schemas = await page.locator('script[type="application/ld+json"]').allTextContents();
  const breadcrumb = schemas.map((text) => JSON.parse(text)).find((schema) => schema['@type'] === 'BreadcrumbList');
  expect(breadcrumb?.itemListElement).toMatchObject([{ name: 'Home' }, { name: 'Events' }]);
  await page.locator('main a[href="/events/great-winter-hunt"]').click();
  await expect(trail.getByRole('link')).toHaveText(['Home', 'Events']);
  await trail.getByRole('link', { name: 'Events' }).click();
  await expect(page).toHaveURL('/events');
  await expect(trail).toHaveCount(0);
});

test('the directory omits retired events and keeps the other event links', async ({ page }) => {
  await page.goto('/events');
  await expect(page.getByRole('heading', { level: 1, name: 'Events' })).toBeVisible();
  for (const event of EVENTS) {
    const card = page.locator(`main a.tool-card[href="/events/${slug(event.id)}"]`);
    if (event.retired) await expect(card).toHaveCount(0);
    else await expect(card).toContainText(event.name);
  }
});

test('an event page lists its areas, mice, and past years', async ({ page }) => {
  await page.goto('/events/great-winter-hunt');
  await expect(page.getByRole('heading', { level: 1, name: 'Great Winter Hunt' })).toBeVisible();
  const areas = page.getByRole('region', { name: 'Areas' });
  await expect(areas.locator('a[href="/locations/ice-fortress"]')).toContainText('Ice Fortress');
  await expect(page.getByRole('link', { name: 'Glazy Mouse' }).first()).toHaveAttribute('href', '/mice/glazed');
  const years = page.getByRole('region', { name: 'Past years' });
  await expect(years.getByRole('link', { name: 'Great Winter Hunt 2026' })).toBeVisible();
  await expect(years.getByText('8 December 2026 to 5 January 2027 (areas open until 12 January 2027)')).toBeVisible();
});

test('an event area has a location page that links back to its event', async ({ page }) => {
  await page.goto('/locations/ice-fortress');
  await expect(page.getByRole('heading', { level: 1, name: 'Ice Fortress' })).toBeVisible();
  const note = page.getByRole('navigation', { name: 'Event' });
  await expect(note.getByRole('link', { name: 'Great Winter Hunt' })).toHaveAttribute(
    'href',
    '/events/great-winter-hunt',
  );
  await expect(note.getByRole('link', { name: 'Cinnamon Hill' })).toHaveAttribute('href', '/locations/cinnamon-hill');
  await expect(
    page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Events' }),
  ).toBeVisible();
  await expect(page.getByRole('region', { name: 'Getting here' }).getByText('Recruit or higher')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Glazy Mouse' }).first()).toBeVisible();

  // Ronza's mice are listed under a shorter name in the game data.
  await page.goto('/locations/ronzas-traveling-shoppe');
  await expect(page.getByRole('heading', { name: /mice? found here/ })).toBeVisible();
});

test('event mice and items say which event they belong to', async ({ page }) => {
  await page.goto('/mice/glazed');
  await expect(page.getByRole('link', { name: 'Great Winter Hunt' }).first()).toHaveAttribute(
    'href',
    '/events/great-winter-hunt',
  );
  await page.goto('/items/confetti-collectible');
  await expect(page.getByRole('link', { name: 'MouseHunt Birthday' }).first()).toHaveAttribute(
    'href',
    '/events/birthday',
  );
  await page.goto('/items/brie-cheese');
  await expect(page.getByText(/^Part of /)).toHaveCount(0);
});

test('an event page lists its limited edition items by year, and the items link back', async ({ page }) => {
  await page.goto('/events/halloween');
  const past = page.getByRole('region', { name: 'Limited edition items by year' });
  await past.getByText('2012', { exact: true }).click();
  await expect(past.getByRole('link', { name: 'Terrifying Spider Trap' })).toHaveAttribute(
    'href',
    '/items/terrifying-spider-weapon',
  );
  await page.goto('/items/terrifying-spider-weapon');
  await expect(page.getByRole('link', { name: 'More Halloween items by year' })).toHaveAttribute(
    'href',
    '/events/halloween#past-items',
  );
});
