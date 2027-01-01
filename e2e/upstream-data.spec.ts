import { expect, test } from './fixtures';

test('a mouse page names its map group and what it counts toward', async ({ page }) => {
  await page.goto('/mice/sly-skulking-scrapper');
  const groups = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Map groups' }) });
  await expect(groups).toContainText('Dock (SPS/SRR) on the Cerulean Skyport Map');
  await page.goto('/mice/acolyte');
  const counts = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Counts toward' }) });
  await expect(counts).toContainText('mastery on King’s Crowns');
});

test('a mouse with no hunting records says where to find it', async ({ page }) => {
  await page.goto('/mice/leprechaun');
  await expect(page.getByText(/The Leprechaun is the rarest prize mouse/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'MHWiki' }).first()).toHaveAttribute('href', /mhwiki\.hitgrab\.com/);
});

test('the M400 page lists where an assignment can send you', async ({ page }) => {
  await page.goto('/mice/m400');
  const section = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: 'Where an M400 assignment can send you' }) });
  await expect(section.getByRole('link', { name: 'Crystal Library' })).toBeVisible();
  await expect(section.getByRole('link', { name: 'Effervescent Mouse' })).toBeVisible();
});

test('a mouse on retired maps gets their event and chests', async ({ page }) => {
  await page.goto('/mice/ornament');
  const past = page.locator('section').filter({ has: page.getByRole('heading', { name: 'About its past maps' }) });
  await expect(past).toContainText('Naughty 2022 List (Great Winter Hunt 2022)');
  await expect(past.getByRole('link', { name: 'Rare Naughty Treasure Chest' })).toBeVisible();
});

test('a chest names the past map that awards it', async ({ page }) => {
  await page.goto('/items/naughty-2020-list-chest-convertible');
  const section = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Maps that award it' }) });
  await expect(section).toContainText('Naughty 2020 List (Great Winter Hunt 2020)');
});

test('location pages show map groups and Library tasks', async ({ page }) => {
  await page.goto('/locations/fort-rox');
  await expect(page.getByRole('heading', { name: 'Map groups' })).toBeVisible();
  await page.getByText('Show map categories and mice').click();
  await expect(page.getByRole('heading', { name: 'Twilight, Midnight, Pitch' })).toBeVisible();

  await page.goto('/locations/crystal-library');
  const tasks = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: 'Mice the research assignments ask for' }) });
  await expect(tasks.getByRole('link', { name: 'Bookborn Mouse' }).first()).toBeVisible();
});

test('the power type page lists the mice for its mastery', async ({ page }) => {
  await page.goto('/reference/power-types/hydro');
  await expect(page.getByRole('heading', { name: 'King’s Crowns mastery' })).toBeVisible();
  await page.getByText(/Show the \d+ mice/).click();
  await expect(page.getByRole('link', { name: 'Mermouse', exact: true })).toBeVisible();
});

test('the map planner sorts a map’s mice into its groups', async ({ page }) => {
  await page.goto('/map-planner');
  await page
    .getByRole('textbox')
    .first()
    .fill(
      ['Sly Skulking Scrapper', 'Stubby Scrap Scavenger', 'Covetous Canister Thief', 'Captain Crook', 'Glazy'].join(
        '\n',
      ),
    );
  const section = page.locator('section').filter({ has: page.getByRole('heading', { name: 'By map group' }) });
  await expect(section).toContainText('Cerulean Skyport Map');
  await expect(section.getByRole('heading', { name: 'Dock (SPS/SRR)' })).toBeVisible();
  await expect(section.getByRole('heading', { name: 'Not in these groups' })).toBeVisible();
  await expect(section.getByRole('link', { name: 'Glazy Mouse' })).toBeVisible();
});
